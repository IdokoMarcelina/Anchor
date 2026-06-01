// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {PoolKey} from "@uniswap/v4-core/src/types/PoolKey.sol";
import {PoolId, PoolIdLibrary} from "@uniswap/v4-core/src/types/PoolId.sol";

import {IRiskOracle} from "./interfaces/IRiskOracle.sol";
import {AnchorHook} from "./AnchorHook.sol";

// SentryRSC — Reactive Smart Contract deployed on the Reactive Network.
//
// Monitors RiskOracle.RiskUpdated events. When a pool's score exceeds a
// subscribed LP's configured threshold, it calls AnchorHook.rebalanceRange()
// to tighten their tick range and calls AnchorHook.claimProfit() to sweep
// any earned fees into the vault before losses compound.
//
// Deploy this contract on the Reactive Network testnet.
// The AnchorHook on Unichain Sepolia must have this contract set as `sentryRSC`.
contract SentryRSC is Ownable {
    using PoolIdLibrary for PoolKey;

    IRiskOracle public riskOracle;
    AnchorHook  public hook;

    // Configurable per-pool narrowing factor: fraction of half-width to cut, in BPS.
    // Default 2000 = cut 20% off each side → 60% of original range width.
    uint256 public narrowingBps = 2000;

    // Global minimum confidence required to trigger defense.
    uint8 public minConfidence = 50;

    // LP subscription state.
    struct Subscription {
        PoolKey poolKey;
        bool active;
    }

    // lp → poolId → subscription
    mapping(address => mapping(bytes32 => Subscription)) public subscriptions;
    // poolId → list of subscribed LP addresses (append-only for Reactive iteration)
    mapping(bytes32 => address[]) private _subscribers;

    event Subscribed(address indexed lp, bytes32 indexed poolId);
    event Unsubscribed(address indexed lp, bytes32 indexed poolId);
    event DefenseTriggered(address indexed lp, bytes32 indexed poolId, uint8 score, int24 newLower, int24 newUpper);
    event NarrowingUpdated(uint256 bps);

    error AlreadySubscribed();
    error NotSubscribed();
    error InvalidNarrowing();

    constructor(address owner_, IRiskOracle oracle_, AnchorHook hook_) Ownable(owner_) {
        riskOracle = oracle_;
        hook = hook_;
    }

    // ── Admin ──────────────────────────────────────────────────────────────────

    function setNarrowingBps(uint256 bps) external onlyOwner {
        if (bps == 0 || bps > 5000) revert InvalidNarrowing();
        narrowingBps = bps;
        emit NarrowingUpdated(bps);
    }

    function setMinConfidence(uint8 conf) external onlyOwner {
        minConfidence = conf;
    }

    // ── LP subscription ────────────────────────────────────────────────────────

    // LP passes their PoolKey so SentryRSC can call the hook with the correct key.
    function subscribe(PoolKey calldata key) external {
        bytes32 pid = PoolId.unwrap(key.toId());
        if (subscriptions[msg.sender][pid].active) revert AlreadySubscribed();

        subscriptions[msg.sender][pid] = Subscription(key, true);
        _subscribers[pid].push(msg.sender);
        emit Subscribed(msg.sender, pid);
    }

    function unsubscribe(bytes32 poolId) external {
        if (!subscriptions[msg.sender][poolId].active) revert NotSubscribed();
        subscriptions[msg.sender][poolId].active = false;
        emit Unsubscribed(msg.sender, poolId);
    }

    function isSubscribed(address lp, bytes32 poolId) external view returns (bool) {
        return subscriptions[lp][poolId].active;
    }

    function subscriberCount(bytes32 poolId) external view returns (uint256) {
        return _subscribers[poolId].length;
    }

    // ── Reactive callback ──────────────────────────────────────────────────────

    // Called by the Reactive Network runtime when RiskOracle emits RiskUpdated.
    // On Unichain Sepolia testnet this can also be called directly by an authorised keeper.
    function react(bytes32 poolId, uint8 score, uint8 confidence) external {
        if (confidence < minConfidence) return;

        address[] storage subs = _subscribers[poolId];
        uint256 n = subs.length;
        for (uint256 i; i < n; ) {
            address lp = subs[i];
            if (subscriptions[lp][poolId].active) {
                _defend(lp, poolId, score);
            }
            unchecked { ++i; }
        }
    }

    // ── Internal ───────────────────────────────────────────────────────────────

    function _defend(address lp, bytes32 poolId, uint8 score) internal {
        AnchorHook.LPPosition memory pos = hook.getPosition(lp, poolId);
        if (pos.liquidity == 0) return;

        AnchorHook.UserProfile memory profile = hook.getProfile(lp);
        uint8 threshold = _riskThreshold(profile.mode);
        if (score < threshold) return;

        (int24 newLower, int24 newUpper) = _narrowRange(
            pos.tickLower, pos.tickUpper, hook.currentTick(poolId)
        );

        PoolKey memory key = subscriptions[lp][poolId].poolKey;

        // Rebalance recorded in hook storage + emit for off-chain position migration.
        try hook.rebalanceRange(key, lp, newLower, newUpper) {
            emit DefenseTriggered(lp, poolId, score, newLower, newUpper);
        } catch {
            // Cooldown active or no position — skip silently.
        }

        // Sweep any earned profit to vault.
        try hook.claimProfit(key, lp) {} catch {}
    }

    function _narrowRange(int24 lower, int24 upper, int24 center)
        internal
        view
        returns (int24 newLower, int24 newUpper)
    {
        int24 halfWidth = (upper - lower) / 2;
        int24 cut = int24(int256((uint256(int256(halfWidth)) * narrowingBps) / 10_000));

        newLower = center - halfWidth + cut;
        newUpper = center + halfWidth - cut;

        if (newLower >= newUpper) {
            newLower = center - 1;
            newUpper = center + 1;
        }
    }

    function _riskThreshold(AnchorHook.RiskMode mode) internal pure returns (uint8) {
        if (mode == AnchorHook.RiskMode.Safe) return 40;
        if (mode == AnchorHook.RiskMode.Balanced) return 60;
        return 80;
    }
}
