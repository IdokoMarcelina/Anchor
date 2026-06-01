// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {Script, console2} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IPoolManager} from "@uniswap/v4-core/src/interfaces/IPoolManager.sol";
import {IHooks} from "@uniswap/v4-core/src/interfaces/IHooks.sol";
import {PoolKey} from "@uniswap/v4-core/src/types/PoolKey.sol";
import {Currency} from "@uniswap/v4-core/src/types/Currency.sol";

import {MockERC20} from "../src/test/MockERC20.sol";
import {AnchorHook} from "../src/AnchorHook.sol";
import {ProtectionVault} from "../src/ProtectionVault.sol";
import {SentryRSC} from "../src/SentryRSC.sol";
import {IRiskOracle} from "../src/interfaces/IRiskOracle.sol";
import {IProtectionVault} from "../src/interfaces/IProtectionVault.sol";

// ─────────────────────────────────────────────────────────────────────────────
// Testnet interaction scripts — run these after Deploy.s.sol completes.
//
// Usage (all on Unichain Sepolia unless noted):
//
//   Mint test tokens (once per user):
//     forge script script/Interact.s.sol:MintTokens --rpc-url $UNICHAIN_SEPOLIA_RPC_URL --broadcast
//
//   Set your risk profile before adding liquidity:
//     forge script script/Interact.s.sol:SetProfile --rpc-url $UNICHAIN_SEPOLIA_RPC_URL --broadcast
//
//   Subscribe your position to Sentry auto-defence:
//     forge script script/Interact.s.sol:Subscribe --rpc-url $UNICHAIN_SEPOLIA_RPC_URL --broadcast
//
//   Claim earned fees into the vault:
//     forge script script/Interact.s.sol:ClaimProfit --rpc-url $UNICHAIN_SEPOLIA_RPC_URL --broadcast
//
//   Withdraw secured funds from vault:
//     forge script script/Interact.s.sol:WithdrawVault --rpc-url $UNICHAIN_SEPOLIA_RPC_URL --broadcast
//
//   Push a manual risk score (relayer only):
//     forge script script/Interact.s.sol:PushRisk --rpc-url $UNICHAIN_SEPOLIA_RPC_URL --broadcast
//
//   Read current state (no broadcast needed):
//     forge script script/Interact.s.sol:ReadState --rpc-url $UNICHAIN_SEPOLIA_RPC_URL
// ─────────────────────────────────────────────────────────────────────────────

// Mint 10,000 WETH-equivalent and 20,000,000 USDC-equivalent to the caller.
// Anyone can call this — MockERC20.mint() is a public faucet (max 1M per call).
contract MintTokens is Script {
    function run() external {
        address weth = vm.envAddress("MOCK_WETH");
        address usdc = vm.envAddress("MOCK_USDC");
        address to   = vm.envAddress("DEPLOYER");

        vm.startBroadcast();
        MockERC20(weth).mint(to, 10 ether);
        MockERC20(usdc).mint(to, 20_000e6);
        vm.stopBroadcast();

        console2.log("Minted 10 WETH and 20,000 USDC to:", to);
        console2.log("WETH balance:", MockERC20(weth).balanceOf(to));
        console2.log("USDC balance:", MockERC20(usdc).balanceOf(to));
    }
}

// Set the caller's Anchor risk profile on-chain.
// RISK_MODE: 0 = Conservative, 1 = Balanced, 2 = Aggressive
// PROFIT_TARGET_BPS: e.g. 500 = 5% profit target before locking
// MIN_CONFIDENCE: e.g. 70 = only act when model is >= 70% confident
// VAULT_STRATEGY: 0 = Stable, 1 = Growth, 2 = Recursive
contract SetProfile is Script {
    function run() external {
        address hook        = vm.envAddress("HOOK_ADDRESS");
        uint8  riskMode     = uint8(vm.envUint("RISK_MODE"));
        uint16 profitBps    = uint16(vm.envUint("PROFIT_TARGET_BPS"));
        uint8  minConf      = uint8(vm.envUint("MIN_CONFIDENCE"));
        uint8  strategy     = uint8(vm.envUint("VAULT_STRATEGY"));

        vm.startBroadcast();
        AnchorHook(hook).setProfile(
            AnchorHook.RiskMode(riskMode),
            profitBps,
            minConf,
            IProtectionVault.Strategy(strategy)
        );
        vm.stopBroadcast();

        console2.log("Profile set for:", vm.envAddress("DEPLOYER"));
        console2.log("  RiskMode:", riskMode);
        console2.log("  ProfitTargetBps:", profitBps);
        console2.log("  MinConfidence:", minConf);
        console2.log("  VaultStrategy:", strategy);
        // @note forge console2 does not support mixed int/string in one call
    }
}

// Subscribe the caller's position to SentryRSC auto-defence.
// After subscribing, the Reactive Network will watch the pool and call
// hook.rebalanceRange() + claimProfit() automatically when risk spikes.
contract Subscribe is Script {
    function run() external {
        address sentryAddr  = vm.envAddress("SENTRY_RSC");
        address hookAddr    = vm.envAddress("HOOK_ADDRESS");
        address token0      = vm.envAddress("TOKEN0");
        address token1      = vm.envAddress("TOKEN1");
        uint24  fee         = uint24(vm.envUint("POOL_FEE"));
        int24   tickSpacing = int24(int256(vm.envUint("TICK_SPACING")));

        PoolKey memory key = PoolKey({
            currency0: Currency.wrap(token0),
            currency1: Currency.wrap(token1),
            fee: fee,
            tickSpacing: tickSpacing,
            hooks: IHooks(hookAddr)
        });

        vm.startBroadcast();
        SentryRSC(sentryAddr).subscribe(key);
        vm.stopBroadcast();

        bytes32 poolId = keccak256(abi.encode(key));
        console2.log("Subscribed to Sentry protection");
        console2.log("  PoolId:", vm.toString(poolId));
    }
}

// Manually claim accumulated fee profit into the ProtectionVault.
// Under normal operation the Sentry RSC does this automatically.
// Run this if you want to manually sweep fees before they compound.
contract ClaimProfit is Script {
    function run() external {
        address hook        = vm.envAddress("HOOK_ADDRESS");
        address token0      = vm.envAddress("TOKEN0");
        address token1      = vm.envAddress("TOKEN1");
        uint24  fee         = uint24(vm.envUint("POOL_FEE"));
        int24   tickSpacing = int24(int256(vm.envUint("TICK_SPACING")));
        address lp          = vm.envAddress("DEPLOYER");

        PoolKey memory key = PoolKey({
            currency0: Currency.wrap(token0),
            currency1: Currency.wrap(token1),
            fee: fee,
            tickSpacing: tickSpacing,
            hooks: IHooks(hook)
        });

        vm.startBroadcast();
        AnchorHook(hook).claimProfit(key, lp);
        vm.stopBroadcast();

        console2.log("ClaimProfit called for:", lp);
    }
}

// Withdraw all vault shares back to stable tokens.
// VAULT_SHARES: exact share count to redeem (use ReadState to check balance first).
contract WithdrawVault is Script {
    function run() external {
        address vault  = vm.envAddress("VAULT_ADDRESS");
        uint256 shares = vm.envUint("VAULT_SHARES");

        vm.startBroadcast();
        uint256 amount = ProtectionVault(vault).withdraw(shares);
        vm.stopBroadcast();

        console2.log("Withdrew from vault");
        console2.log("  Shares redeemed:", shares);
        console2.log("  Stable received:", amount);
    }
}

// Push a manual risk score to RiskOracle (relayer role required).
// RISK_SCORE: 0-100
// RISK_CONFIDENCE: 0-100
contract PushRisk is Script {
    function run() external {
        address oracle     = vm.envAddress("ORACLE_ADDRESS");
        bytes32 poolId     = vm.envBytes32("POOL_ID");
        uint8   score      = uint8(vm.envUint("RISK_SCORE"));
        uint8   confidence = uint8(vm.envUint("RISK_CONFIDENCE"));

        vm.startBroadcast();
        IRiskOracle(oracle).updateRisk(poolId, score, confidence);
        vm.stopBroadcast();

        console2.log("Risk pushed");
        console2.log("  PoolId:", vm.toString(poolId));
        console2.log("  Score:", uint256(score));
        console2.log("  Confidence:", uint256(confidence));
    }
}

// Read current on-chain state — no broadcast, safe to run any time.
contract ReadState is Script {
    function run() external view {
        address hook    = vm.envAddress("HOOK_ADDRESS");
        address vault   = vm.envAddress("VAULT_ADDRESS");
        address oracle  = vm.envAddress("ORACLE_ADDRESS");
        address lp      = vm.envAddress("DEPLOYER");
        bytes32 poolId  = vm.envBytes32("POOL_ID");
        address token0  = vm.envAddress("TOKEN0");
        address token1  = vm.envAddress("TOKEN1");
        uint24  fee     = uint24(vm.envUint("POOL_FEE"));
        int24   ts      = int24(int256(vm.envUint("TICK_SPACING")));

        PoolKey memory key = PoolKey({
            currency0: Currency.wrap(token0),
            currency1: Currency.wrap(token1),
            fee: fee,
            tickSpacing: ts,
            hooks: IHooks(hook)
        });

        // Position summary from hook.
        (
            int24 tickLower,
            int24 tickUpper,
            uint128 liquidity,
            int24 entryTick,
            int24 latestTick,
            uint256 lastRebalanceBlock
        ) = AnchorHook(hook).getPositionSummary(lp, poolId);

        console2.log("=== Position ===");
        console2.log("  TickLower:", uint256(int256(tickLower)));
        console2.log("  TickUpper:", uint256(int256(tickUpper)));
        console2.log("  Liquidity:", liquidity);
        console2.log("  EntryTick:", uint256(int256(entryTick)));
        console2.log("  LatestTick:", uint256(int256(latestTick)));
        console2.log("  LastRebalanceBlock:", lastRebalanceBlock);

        // Vault balances.
        (uint256 stableBalance, uint256 growthShares) = ProtectionVault(vault).allBalances(lp);
        console2.log("=== Vault ===");
        console2.log("  StableBalance:", stableBalance);
        console2.log("  GrowthShares:", growthShares);

        // Oracle state.
        (uint8 score, uint8 confidence, uint256 updatedAt) = IRiskOracle(oracle).getRisk(poolId);
        bool stale = IRiskOracle(oracle).isStale(poolId);
        console2.log("=== Risk Oracle ===");
        console2.log("  Score:", uint256(score));
        console2.log("  Confidence:", uint256(confidence));
        console2.log("  UpdatedAt:", updatedAt);
        console2.log("  Stale:", stale);
    }
}
