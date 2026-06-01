// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {Script, console2} from "forge-std/Script.sol";
import {IHooks} from "@uniswap/v4-core/src/interfaces/IHooks.sol";
import {IPoolManager} from "@uniswap/v4-core/src/interfaces/IPoolManager.sol";
import {PoolKey} from "@uniswap/v4-core/src/types/PoolKey.sol";
import {Currency} from "@uniswap/v4-core/src/types/Currency.sol";
import {Hooks} from "@uniswap/v4-core/src/libraries/Hooks.sol";

import {ProtectionVault} from "../src/ProtectionVault.sol";
import {RiskOracle} from "../src/RiskOracle.sol";
import {AnchorHook} from "../src/AnchorHook.sol";
import {SentryRSC} from "../src/SentryRSC.sol";
import {MockERC20} from "../src/test/MockERC20.sol";
import {HookMiner} from "../src/test/HookMiner.sol";
import {IRiskOracle} from "../src/interfaces/IRiskOracle.sol";
import {IProtectionVault} from "../src/interfaces/IProtectionVault.sol";

// ─────────────────────────────────────────────────────────────────────────────
// Deploy order for Anchor on Unichain Sepolia + Reactive Network:
//
//   Step 1 (testnet only):
//     forge script script/Deploy.s.sol:DeployMockTokens --rpc-url $UNICHAIN_SEPOLIA_RPC_URL --broadcast
//
//   Step 2:
//     forge script script/Deploy.s.sol:DeployVault --rpc-url $UNICHAIN_SEPOLIA_RPC_URL --broadcast --verify
//
//   Step 3:
//     forge script script/Deploy.s.sol:DeployOracle --rpc-url $UNICHAIN_SEPOLIA_RPC_URL --broadcast --verify
//
//   Step 4 (mines CREATE2 salt + deploys hook):
//     forge script script/Deploy.s.sol:DeployHook --rpc-url $UNICHAIN_SEPOLIA_RPC_URL --broadcast --verify
//
//   Step 5:
//     forge script script/Deploy.s.sol:WireContracts --rpc-url $UNICHAIN_SEPOLIA_RPC_URL --broadcast
//
//   Step 6 (on Reactive Network RPC):
//     forge script script/Deploy.s.sol:DeployRSC --rpc-url $REACTIVE_RPC_URL --broadcast
//
//   Step 7 (set sentryRSC on hook after step 6):
//     SENTRY_RSC=0x... forge script script/Deploy.s.sol:WireContracts --rpc-url $UNICHAIN_SEPOLIA_RPC_URL --broadcast
//
//   Step 8 (initialise pool):
//     forge script script/Deploy.s.sol:RegisterPool --rpc-url $UNICHAIN_SEPOLIA_RPC_URL --broadcast
// ─────────────────────────────────────────────────────────────────────────────

// Step 1 — Deploy mock WETH and USDC for testnet users to self-fund.
contract DeployMockTokens is Script {
    function run() external {
        address deployer = vm.envAddress("DEPLOYER");
        vm.startBroadcast();

        MockERC20 weth = new MockERC20("Wrapped Ether", "WETH", 18, deployer);
        MockERC20 usdc = new MockERC20("USD Coin", "USDC", 6, deployer);

        // Seed deployer with initial supply for pool setup.
        weth.ownerMint(deployer, 100 ether);
        usdc.ownerMint(deployer, 200_000e6);

        vm.stopBroadcast();

        // Ensure token0 < token1 (Uniswap v4 requires sorted order).
        (address t0, address t1) = address(weth) < address(usdc)
            ? (address(weth), address(usdc))
            : (address(usdc), address(weth));

        console2.log("MockWETH:", address(weth));
        console2.log("MockUSDC:", address(usdc));
        console2.log("TOKEN0 (sorted):", t0);
        console2.log("TOKEN1 (sorted):", t1);
        console2.log("Set TOKEN0, TOKEN1, USDC_ADDRESS in .env");
    }
}

// Step 2 — Deploy ProtectionVault.
contract DeployVault is Script {
    function run() external returns (address vault) {
        address deployer   = vm.envAddress("DEPLOYER");
        address stableToken = vm.envAddress("USDC_ADDRESS");
        address yieldVault  = vm.envOr("YIELD_VAULT", address(0));

        vm.startBroadcast();
        ProtectionVault v = new ProtectionVault(deployer, stableToken, yieldVault);
        vm.stopBroadcast();

        vault = address(v);
        console2.log("ProtectionVault:", vault);
        console2.log("Set VAULT_ADDRESS in .env");
    }
}

// Step 3 — Deploy RiskOracle and authorise the relayer.
contract DeployOracle is Script {
    function run() external returns (address oracle) {
        address deployer = vm.envAddress("DEPLOYER");
        address relayer  = vm.envOr("RELAYER_ADDRESS", deployer);

        vm.startBroadcast();
        RiskOracle o = new RiskOracle(deployer);
        o.setRelayer(relayer, true);
        vm.stopBroadcast();

        oracle = address(o);
        console2.log("RiskOracle:", oracle);
        console2.log("Relayer:", relayer);
        console2.log("Set ORACLE_ADDRESS in .env");
    }
}

// Step 4 — Mine a valid CREATE2 salt and deploy AnchorHook.
// The hook address lower 14 bits must equal 0x05C0 for Uniswap v4 to recognise
// the registered callbacks. HookMiner iterates salts until it finds a match.
contract DeployHook is Script {
    // Required flag mask for AnchorHook:
    //   BEFORE_SWAP (1<<7) | AFTER_SWAP (1<<6) | AFTER_ADD_LIQ (1<<10) | AFTER_REMOVE_LIQ (1<<8)
    uint160 constant FLAGS = uint160(
        Hooks.BEFORE_SWAP_FLAG |
        Hooks.AFTER_SWAP_FLAG |
        Hooks.AFTER_ADD_LIQUIDITY_FLAG |
        Hooks.AFTER_REMOVE_LIQUIDITY_FLAG
    );

    function run() external returns (address hook) {
        address deployer    = vm.envAddress("DEPLOYER");
        address poolManager = vm.envAddress("POOL_MANAGER");
        address oracle      = vm.envAddress("ORACLE_ADDRESS");
        address vault       = vm.envAddress("VAULT_ADDRESS");

        bytes memory constructorArgs = abi.encode(
            deployer,
            IPoolManager(poolManager),
            IRiskOracle(oracle),
            IProtectionVault(vault)
        );

        console2.log("Mining CREATE2 salt for flag mask:", FLAGS);
        (address expectedAddr, bytes32 salt) = HookMiner.find(
            deployer,
            FLAGS,
            type(AnchorHook).creationCode,
            constructorArgs
        );
        console2.log("Salt found:", uint256(salt));
        console2.log("Expected hook address:", expectedAddr);

        vm.startBroadcast();
        // Deploy via CREATE2 factory using the mined salt.
        // The EIP-2470 factory deploys via: factory.deploy(initCode, salt)
        bytes memory initCode = abi.encodePacked(type(AnchorHook).creationCode, constructorArgs);
        (bool ok, bytes memory ret) = HookMiner.FACTORY.call(abi.encodePacked(salt, initCode));
        require(ok, "CREATE2 deploy failed");
        hook = address(bytes20(ret));
        vm.stopBroadcast();

        require(uint160(hook) & 0x3FFF == FLAGS, "Hook address flags mismatch");
        console2.log("AnchorHook deployed:", hook);
        console2.log("Set HOOK_ADDRESS in .env");
    }
}

// Step 5 — Wire vault → hook authority and (optionally) hook → sentryRSC.
// Run once after DeployHook, then again after DeployRSC with SENTRY_RSC set.
contract WireContracts is Script {
    function run() external {
        address hook   = vm.envAddress("HOOK_ADDRESS");
        address vault  = vm.envAddress("VAULT_ADDRESS");
        address sentry = vm.envOr("SENTRY_RSC", address(0));

        vm.startBroadcast();
        ProtectionVault(vault).setHook(hook);
        if (sentry != address(0)) {
            AnchorHook(hook).setSentryRSC(sentry);
            console2.log("SentryRSC wired:", sentry);
        }
        vm.stopBroadcast();

        console2.log("Vault authorised hook:", hook);
    }
}

// Step 6 — Deploy SentryRSC on the Reactive Network.
// Use --rpc-url $REACTIVE_RPC_URL for this step.
contract DeployRSC is Script {
    function run() external returns (address rsc) {
        address deployer = vm.envAddress("DEPLOYER");
        address oracle   = vm.envAddress("ORACLE_ADDRESS");
        address hook     = vm.envAddress("HOOK_ADDRESS");

        vm.startBroadcast();
        SentryRSC s = new SentryRSC(deployer, IRiskOracle(oracle), AnchorHook(hook));
        vm.stopBroadcast();

        rsc = address(s);
        console2.log("SentryRSC:", rsc);
        console2.log("Set SENTRY_RSC in .env, then re-run WireContracts on Unichain Sepolia");
    }
}

// Step 8 — Initialise a test pool with the hook attached.
contract RegisterPool is Script {
    function run() external {
        address hookAddr    = vm.envAddress("HOOK_ADDRESS");
        address poolManager = vm.envAddress("POOL_MANAGER");
        address token0      = vm.envAddress("TOKEN0");
        address token1      = vm.envAddress("TOKEN1");
        uint24  fee         = uint24(vm.envUint("POOL_FEE"));         // e.g. 3000
        int24   tickSpacing = int24(int256(vm.envUint("TICK_SPACING"))); // e.g. 60
        uint160 sqrtPrice   = uint160(vm.envUint("INITIAL_SQRT_PRICE")); // see note below

        // sqrtPrice = sqrt(price) * 2^96
        // For WETH/USDC at price ~2000 USDC per WETH (6 decimals):
        //   price = 2000 * 1e6 / 1e18 = 2e-9
        //   sqrtPrice = sqrt(2e-9) * 2^96 ≈ 3961408125713216879677197516800

        require(token0 < token1, "Tokens must be sorted: token0 < token1");

        PoolKey memory key = PoolKey({
            currency0: Currency.wrap(token0),
            currency1: Currency.wrap(token1),
            fee: fee,
            tickSpacing: tickSpacing,
            hooks: IHooks(hookAddr)
        });

        vm.startBroadcast();
        IPoolManager(poolManager).initialize(key, sqrtPrice);
        vm.stopBroadcast();

        // Compute and log the PoolId so it can be set in .env.
        bytes32 poolId = keccak256(abi.encode(key));
        console2.log("Pool initialised");
        console2.logBytes32(poolId);
        console2.log("Set POOL_ID in .env");
    }
}
