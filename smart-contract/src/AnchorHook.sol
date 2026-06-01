// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {IHooks} from "@uniswap/v4-core/src/interfaces/IHooks.sol";
import {IPoolManager} from "@uniswap/v4-core/src/interfaces/IPoolManager.sol";
import {PoolKey} from "@uniswap/v4-core/src/types/PoolKey.sol";
import {PoolId, PoolIdLibrary} from "@uniswap/v4-core/src/types/PoolId.sol";
import {BalanceDelta} from "@uniswap/v4-core/src/types/BalanceDelta.sol";
import {BeforeSwapDelta, BeforeSwapDeltaLibrary} from "@uniswap/v4-core/src/types/BeforeSwapDelta.sol";
import {BalanceDeltaLibrary} from "@uniswap/v4-core/src/types/BalanceDelta.sol";
import {Currency} from "@uniswap/v4-core/src/types/Currency.sol";
import {StateLibrary} from "@uniswap/v4-core/src/libraries/StateLibrary.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

import {IRiskOracle} from "./interfaces/IRiskOracle.sol";
import {IProtectionVault} from "./interfaces/IProtectionVault.sol";

// AnchorHook — Uniswap v4 hook for the Anchor Predict→Defend→Secure loop.
//
// Hook address flag mask (must be mined via HookMiner / CREATE2):
//   BEFORE_SWAP_FLAG            = 1 << 7   = 0x0080
//   AFTER_SWAP_FLAG             = 1 << 6   = 0x0040
//   AFTER_ADD_LIQUIDITY_FLAG    = 1 << 10  = 0x0400
//   AFTER_REMOVE_LIQUIDITY_FLAG = 1 << 8   = 0x0100
//   Combined                               = 0x05C0
contract AnchorHook is IHooks, Ownable {
    using PoolIdLibrary for PoolKey;
    using StateLibrary for IPoolManager;
    using SafeERC20 for IERC20;

    // ── Types ──────────────────────────────────────────────────────────────────

    enum RiskMode { Safe, Balanced, Aggressive }

    struct UserProfile {
        RiskMode mode;
        uint256 profitTargetBps; // profit needed to trigger anchoring, e.g. 500 = 5%
        uint8 minConfidence;     // minimum AI confidence required to act (0–100)
        IProtectionVault.Strategy vaultStrategy;
    }

    struct LPPosition {
        int24 tickLower;
        int24 tickUpper;
        uint128 liquidity;
        int24 entryTick;
        // feeGrowthInside snapshots at entry, in X128 fixed-point
        uint256 feeGrowthInside0X128;
        uint256 feeGrowthInside1X128;
        uint256 lastRebalanceBlock;
    }

    // ── Constants ──────────────────────────────────────────────────────────────

    uint256 public constant REBALANCE_COOLDOWN = 50; // blocks between rebalances per LP
    uint256 public constant BPS = 10_000;

    uint8 private constant _THRESHOLD_SAFE       = 40;
    uint8 private constant _THRESHOLD_BALANCED   = 60;
    uint8 private constant _THRESHOLD_AGGRESSIVE = 80;

    // ── State ──────────────────────────────────────────────────────────────────

    IPoolManager public immutable poolManager;
    IRiskOracle   public riskOracle;
    IProtectionVault public vault;
    address public sentryRSC; // the SentryRSC contract authorised to call rebalanceRange

    mapping(bytes32 => int24) public currentTick; // poolId → latest observed tick
    // lp → poolId → position
    mapping(address => mapping(bytes32 => LPPosition)) private _positions;
    // lp → profile (set once, reusable across pools)
    mapping(address => UserProfile) private _profiles;

    // ── Events ─────────────────────────────────────────────────────────────────

    event TickObserved(bytes32 indexed poolId, int24 tick);
    event PositionOpened(address indexed lp, bytes32 indexed poolId, int24 tickLower, int24 tickUpper, uint128 liquidity);
    event PositionClosed(address indexed lp, bytes32 indexed poolId);
    event ProfitAnchored(address indexed lp, bytes32 indexed poolId, uint256 amount, address token);
    event RangeRebalanced(address indexed lp, bytes32 indexed poolId, int24 newTickLower, int24 newTickUpper);
    event ProfileSet(address indexed lp, RiskMode mode, uint256 profitTargetBps);
    event SentryRSCSet(address indexed rsc);

    // ── Errors ─────────────────────────────────────────────────────────────────

    error NotPoolManager();
    error NotSentryRSC();
    error NoPosition();
    error RebalanceCooldown();
    error InvalidTickRange();

    // ── Modifiers ──────────────────────────────────────────────────────────────

    modifier onlyPoolManager() {
        if (msg.sender != address(poolManager)) revert NotPoolManager();
        _;
    }

    modifier onlySentry() {
        if (msg.sender != sentryRSC) revert NotSentryRSC();
        _;
    }

    // ── Constructor ────────────────────────────────────────────────────────────

    constructor(
        address owner_,
        IPoolManager poolManager_,
        IRiskOracle riskOracle_,
        IProtectionVault vault_
    ) Ownable(owner_) {
        poolManager = poolManager_;
        riskOracle = riskOracle_;
        vault = vault_;
    }

    // ── Admin ──────────────────────────────────────────────────────────────────

    function setSentryRSC(address rsc) external onlyOwner {
        sentryRSC = rsc;
        emit SentryRSCSet(rsc);
    }

    function setRiskOracle(IRiskOracle oracle) external onlyOwner {
        riskOracle = oracle;
    }

    function setVault(IProtectionVault vault_) external onlyOwner {
        vault = vault_;
    }

    // ── User profile ───────────────────────────────────────────────────────────

    function setProfile(
        RiskMode mode,
        uint256 profitTargetBps,
        uint8 minConfidence,
        IProtectionVault.Strategy vaultStrategy
    ) external {
        _profiles[msg.sender] = UserProfile(mode, profitTargetBps, minConfidence, vaultStrategy);
        emit ProfileSet(msg.sender, mode, profitTargetBps);
    }

    // ── Views ──────────────────────────────────────────────────────────────────

    function getPosition(address lp, bytes32 poolId) external view returns (LPPosition memory) {
        return _positions[lp][poolId];
    }

    function getProfile(address lp) external view returns (UserProfile memory) {
        return _effectiveProfile(lp);
    }

    // Returns data needed for the frontend dashboard in one call.
    function getPositionSummary(address lp, bytes32 poolId)
        external
        view
        returns (
            int24 tickLower,
            int24 tickUpper,
            uint128 liquidity,
            int24 entryTick,
            int24 latestTick,
            uint256 lastRebalanceBlock
        )
    {
        LPPosition memory p = _positions[lp][poolId];
        return (p.tickLower, p.tickUpper, p.liquidity, p.entryTick, currentTick[poolId], p.lastRebalanceBlock);
    }

    // ── IHooks: beforeSwap ─────────────────────────────────────────────────────

    function beforeSwap(
        address,
        PoolKey calldata key,
        IPoolManager.SwapParams calldata,
        bytes calldata
    ) external onlyPoolManager returns (bytes4, BeforeSwapDelta, uint24) {
        bytes32 pid = PoolId.unwrap(key.toId());
        (, int24 tick,,) = poolManager.getSlot0(PoolId.wrap(pid));
        currentTick[pid] = tick;
        emit TickObserved(pid, tick);
        return (IHooks.beforeSwap.selector, BeforeSwapDeltaLibrary.ZERO_DELTA, 0);
    }

    // ── IHooks: afterSwap ──────────────────────────────────────────────────────

    // afterSwap is the profit-anchoring trigger. The swapper (sender) is NOT an LP —
    // we only check the LP that owns a position in this pool against the oracle.
    // The hook cannot enumerate all LPs efficiently here; profit anchoring is instead
    // LP-pull: LPs call claimProfit() themselves, or the SentryRSC calls it for them
    // after detecting a RiskUpdated event. afterSwap is used for tick tracking only.
    function afterSwap(
        address,
        PoolKey calldata key,
        IPoolManager.SwapParams calldata,
        BalanceDelta,
        bytes calldata
    ) external onlyPoolManager returns (bytes4, int128) {
        bytes32 pid = PoolId.unwrap(key.toId());
        // Update tick after the swap settles (more accurate than beforeSwap snapshot).
        (, int24 tick,,) = poolManager.getSlot0(PoolId.wrap(pid));
        currentTick[pid] = tick;
        return (IHooks.afterSwap.selector, 0);
    }

    // ── IHooks: afterAddLiquidity ──────────────────────────────────────────────

    function afterAddLiquidity(
        address sender,
        PoolKey calldata key,
        IPoolManager.ModifyLiquidityParams calldata params,
        BalanceDelta,
        BalanceDelta,
        bytes calldata hookData
    ) external onlyPoolManager returns (bytes4, BalanceDelta) {
        bytes32 pid = PoolId.unwrap(key.toId());
        PoolId poolId = PoolId.wrap(pid);

        (, int24 tick,,) = poolManager.getSlot0(poolId);
        (uint256 fg0, uint256 fg1) = poolManager.getFeeGrowthInside(
            poolId, params.tickLower, params.tickUpper
        );

        uint128 liq = uint128(uint256(int256(params.liquidityDelta)));

        _positions[sender][pid] = LPPosition({
            tickLower: params.tickLower,
            tickUpper: params.tickUpper,
            liquidity: liq,
            entryTick: tick,
            feeGrowthInside0X128: fg0,
            feeGrowthInside1X128: fg1,
            lastRebalanceBlock: block.number
        });

        // Optional: accept profile in hookData so LP can set profile + add liquidity in one tx.
        if (hookData.length == 128) {
            (RiskMode mode, uint256 ptBps, uint8 minConf, IProtectionVault.Strategy s) =
                abi.decode(hookData, (RiskMode, uint256, uint8, IProtectionVault.Strategy));
            _profiles[sender] = UserProfile(mode, ptBps, minConf, s);
            emit ProfileSet(sender, mode, ptBps);
        }

        emit PositionOpened(sender, pid, params.tickLower, params.tickUpper, liq);
        return (IHooks.afterAddLiquidity.selector, BalanceDeltaLibrary.ZERO_DELTA);
    }

    // ── IHooks: afterRemoveLiquidity ───────────────────────────────────────────

    function afterRemoveLiquidity(
        address sender,
        PoolKey calldata key,
        IPoolManager.ModifyLiquidityParams calldata,
        BalanceDelta,
        BalanceDelta,
        bytes calldata
    ) external onlyPoolManager returns (bytes4, BalanceDelta) {
        bytes32 pid = PoolId.unwrap(key.toId());
        delete _positions[sender][pid];
        emit PositionClosed(sender, pid);
        return (IHooks.afterRemoveLiquidity.selector, BalanceDeltaLibrary.ZERO_DELTA);
    }

    // ── IHooks: unused stubs ───────────────────────────────────────────────────
    // These are not registered in the hook flags but must exist to satisfy IHooks.

    function beforeInitialize(address, PoolKey calldata, uint160)
        external pure returns (bytes4) { return IHooks.beforeInitialize.selector; }

    function afterInitialize(address, PoolKey calldata, uint160, int24)
        external pure returns (bytes4) { return IHooks.afterInitialize.selector; }

    function beforeAddLiquidity(address, PoolKey calldata, IPoolManager.ModifyLiquidityParams calldata, bytes calldata)
        external pure returns (bytes4) { return IHooks.beforeAddLiquidity.selector; }

    function beforeRemoveLiquidity(address, PoolKey calldata, IPoolManager.ModifyLiquidityParams calldata, bytes calldata)
        external pure returns (bytes4) { return IHooks.beforeRemoveLiquidity.selector; }

    function beforeDonate(address, PoolKey calldata, uint256, uint256, bytes calldata)
        external pure returns (bytes4) { return IHooks.beforeDonate.selector; }

    function afterDonate(address, PoolKey calldata, uint256, uint256, bytes calldata)
        external pure returns (bytes4) { return IHooks.afterDonate.selector; }

    // ── Profit anchoring (pull model) ──────────────────────────────────────────

    // LPs call this themselves, or SentryRSC calls it on their behalf.
    // Checks the oracle, computes earned fees, sweeps surplus to vault.
    function claimProfit(PoolKey calldata key, address lp) external {
        // Caller must be the LP or the authorised SentryRSC.
        require(msg.sender == lp || msg.sender == sentryRSC, "Anchor: not authorised");

        bytes32 pid = PoolId.unwrap(key.toId());
        LPPosition storage pos = _positions[lp][pid];
        if (pos.liquidity == 0) revert NoPosition();

        UserProfile memory profile = _effectiveProfile(lp);

        // Respect oracle confidence gate.
        (uint8 score, uint8 conf, uint256 updatedAt) = riskOracle.getRisk(pid);
        bool oracleFresh = updatedAt > 0 && !riskOracle.isStale(pid);
        if (oracleFresh && conf < profile.minConfidence) return;

        // Compute fees earned since position was opened / last snapshot.
        (uint256 fg0, uint256 fg1) = poolManager.getFeeGrowthInside(
            PoolId.wrap(pid), pos.tickLower, pos.tickUpper
        );
        uint256 earned0 = _feesOwed(fg0, pos.feeGrowthInside0X128, pos.liquidity);
        uint256 earned1 = _feesOwed(fg1, pos.feeGrowthInside1X128, pos.liquidity);

        // Update snapshots so we don't double-count.
        pos.feeGrowthInside0X128 = fg0;
        pos.feeGrowthInside1X128 = fg1;

        uint256 totalEarned = earned0 + earned1; // simplified; both in token units
        if (totalEarned == 0) return;

        uint256 threshold = (totalEarned * profile.profitTargetBps) / BPS;
        if (totalEarned < threshold) return;

        uint256 surplus = totalEarned - threshold;
        if (surplus == 0) return;

        // Only anchor token0 surplus for MVP. Full dual-token anchoring in v2.
        address token0 = Currency.unwrap(key.currency0);
        uint256 available = IERC20(token0).balanceOf(address(this));
        if (available < surplus) surplus = available;
        if (surplus == 0) return;

        IERC20(token0).forceApprove(address(vault), surplus);
        vault.deposit(lp, surplus, token0, profile.vaultStrategy);
        emit ProfitAnchored(lp, pid, surplus, token0);

        // Emit signal for SentryRSC if oracle risk is above threshold.
        if (oracleFresh && score >= _riskThreshold(profile.mode)) {
            emit TickObserved(pid, currentTick[pid]);
        }
    }

    // ── Range rebalancing (SentryRSC entry point) ──────────────────────────────

    // Called by SentryRSC when the AI risk score exceeds the LP's threshold.
    // Records the new range in storage; actual liquidity migration is event-driven
    // and handled off-chain via the PositionManager for MVP.
    // Full on-chain migration requires poolManager.unlock() + PositionManager integration (v2).
    function rebalanceRange(
        PoolKey calldata key,
        address lp,
        int24 newTickLower,
        int24 newTickUpper
    ) external onlySentry {
        if (newTickLower >= newTickUpper) revert InvalidTickRange();

        bytes32 pid = PoolId.unwrap(key.toId());
        LPPosition storage pos = _positions[lp][pid];
        if (pos.liquidity == 0) revert NoPosition();
        if (block.number < pos.lastRebalanceBlock + REBALANCE_COOLDOWN) revert RebalanceCooldown();

        pos.tickLower = newTickLower;
        pos.tickUpper = newTickUpper;
        pos.lastRebalanceBlock = block.number;

        emit RangeRebalanced(lp, pid, newTickLower, newTickUpper);
    }

    // ── Internal ───────────────────────────────────────────────────────────────

    // Standard Uniswap fee owed calculation (Q128 fixed-point).
    function _feesOwed(uint256 fgNow, uint256 fgEntry, uint128 liquidity)
        private
        pure
        returns (uint256)
    {
        if (fgNow <= fgEntry) return 0;
        return ((fgNow - fgEntry) * liquidity) >> 128;
    }

    function _riskThreshold(RiskMode mode) private pure returns (uint8) {
        if (mode == RiskMode.Safe) return _THRESHOLD_SAFE;
        if (mode == RiskMode.Balanced) return _THRESHOLD_BALANCED;
        return _THRESHOLD_AGGRESSIVE;
    }

    function _effectiveProfile(address lp) private view returns (UserProfile memory p) {
        p = _profiles[lp];
        // Default: Safe mode, 5% profit target, 60% confidence, Stable vault.
        if (p.profitTargetBps == 0) {
            p = UserProfile(RiskMode.Safe, 500, 60, IProtectionVault.Strategy.Stable);
        }
    }
}
