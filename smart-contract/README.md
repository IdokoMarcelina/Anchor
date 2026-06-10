[deployed frontend url]
(https://anchor-gamma-rust.vercel.app)

[presentation slides]
(https://docs.google.com/presentation/d/1bQDo8c9x4KqQmortGiNKfBsu8WmA2I2m/edit?usp=drivesdk&ouid=116906296386985599587&rtpof=true&sd=true)

[Demo Video](https://www.loom.com/share/2a7edf1eb03f421490b1e14ea710b09f)

# Anchor — Smart Liquidity Protection

**Unichain Sepolia × Reactive Network — uniswap v4**

Anchor is an AI-powered LP protection system built on **Uniswap v4 hooks** and **Reactive Network** and deloyed on unichain sepolia. It predicts impermanent loss before it compounds, automatically adjusts liquidity exposure via SentryRSC, and locks in profits into a Protection Vault before gains disappear.

---

### Contracts

| Contract        | Address                                      | Explorer                                                                                                     |
| --------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| AnchorHook      | `0x13BD89b43F84331EfEB932b0a39C8BB8c5f305C0` | [Blockscout](https://unichain-sepolia.blockscout.com/address/0x13BD89b43F84331EfEB932b0a39C8BB8c5f305C0)     |
| ProtectionVault | `0xAdD88a475fF5227D745CB535D0a6B14F5f2e52ea` | [Blockscout](https://unichain-sepolia.blockscout.com/address/0xAdD88a475fF5227D745CB535D0a6B14F5f2e52ea)     |
| RiskOracle      | `0x723F2cD671D8923d2F9F7FC50606d0751f9A3715` | [Blockscout](https://unichain-sepolia.blockscout.com/address/0x723F2cD671D8923d2F9F7FC50606d0751f9A3715)     |
| MockUSDC        | `0x6604BE38d89F3198131cFe0AAd18047a679914dD` | [Blockscout](https://unichain-sepolia.blockscout.com/address/0x6604BE38d89F3198131cFe0AAd18047a679914dD)     |
| MockWETH        | `0xeBa0DbA653486b946E27869f32c6bCfc0d6D1a79` | [Blockscout](https://unichain-sepolia.blockscout.com/address/0xeBa0DbA653486b946E27869f32c6bCfc0d6D1a79)     |
| PoolManager     | `0x00B036B58a818B1BC34d502D3fE730Db729e62AC` | [Blockscout](https://unichain-sepolia.blockscout.com/address/0x00B036B58a818B1BC34d502D3fE730Db729e62AC)     |
| **SentryRSC**   | `0x203B377f9a23aA9B18d34eB0047D40d7f37e2674` | [Reactscan (Reactive Lasna)](https://lasna.reactscan.net/address/0x203B377f9a23aA9B18d34eB0047D40d7f37e2674) |

**Deployer:** `0x4c1F0c4b35Fc1f7Af2e16445Ba84fEF2A87A5099`

---

## How It Works

### The Protection Loop — Predict → Defend → Secure

#### 1. Predict (RiskOracle + Off-chain AI)

An off-chain AI model analyzes:

- Swap velocity and volume per pool
- Liquidity depth changes
- Perpetual market funding rates
- Historical IL patterns

It produces a **divergence risk score (0–100)** and **confidence level (0–100%)**, published to the `RiskOracle` contract via `updateRisk()`. The oracle enforces a 10-minute staleness window — outdated scores are ignored, protecting against stale data.

#### 2. Defend (SentryRSC on Reactive Network)

LPs subscribe to `SentryRSC` (deployed on **Reactive Lasna**) by calling `subscribe()` with their PoolKey. SentryRSC monitors the RiskOracle's `RiskUpdated` events cross-chain. When a subscribed LP's pool score exceeds their configured threshold:

1. **`rebalanceRange()`** — the LP's tick range is narrowed to ~60% of its original width around the current price, reducing concentrated IL exposure
2. **`claimProfit()`** — any accrued fees are swept to the Protection Vault before losses compound

The LP's `RiskMode` setting defines the trigger:
| Mode | Trigger Threshold | Use Case |
|---|---|---|
| Safe | Risk ≥ 40 | Conservative, low tolerance |
| Balanced | Risk ≥ 60 | Default, balanced risk/reward |
| Aggressive | Risk ≥ 80 | Maximum exposure, extreme defense only |

#### 3. Secure (ProtectionVault)

When `claimProfit()` is called (manually or by SentryRSC):

1. The AnchorHook computes fees earned since the position was opened (using Uniswap v4 `feeGrowthInside` snapshots)
2. The LP's **profit target** (in basis points) determines the split:
   - **Profit target %** → sent directly to the LP's wallet
   - **Surplus %** → deposited into `ProtectionVault` via `deposit()`
3. The vault holds funds per-LP under their chosen **strategy**:
   - **Stable** — held as USDC (safe)
   - **Growth** — deposited into an ERC-4626 yield vault
   - **Recursive** — redeployed as LP liquidity (off-chain orchestrated)

Funds are withdrawable anytime with no lockup via `withdraw()`.

---

## User Flow

### 1. Get Test Tokens

Mint 10 MockWETH + 20,000 MockUSDC from the faucet on the Overview page. Tokens are live on Unichain Sepolia.

### 2. Set Risk Profile

Configure RiskMode, Profit Target (bps), Min Confidence, and Vault Strategy. Saved on-chain via `AnchorHook.setProfile()`.

### 3. Add Concentrated Liquidity

Deposit WETH + USDC into the Uniswap v4 pool. The AnchorHook's `afterAddLiquidity()` records the position, capturing tick range, entry tick, and fee growth snapshots. Optionally encode your profile into `hookData` (128 bytes) to set risk preferences in a single transaction.

### 4. Activate Sentry

Subscribe to SentryRSC on Reactive Lasna. This registers your wallet and PoolKey, enabling automated defense.

### 5. Accrue Fees

Real swap volume generates trading fees. In the demo, "Trigger Swap Trade" simulates this.

### 6. Sweep Surplus

Call `claimProfit()` to harvest fees — surplus goes to the vault, the profit share to your wallet.

### 7. Push Risk Score (Demo)

Publish a risk score to the RiskOracle. If thresholds are crossed and Sentry is active, the full auto-defense loop fires: range narrowed + profit swept.

### 8. Withdraw

Pull secured USDC from the Protection Vault back to your wallet anytime.

---

## Smart Contract Details

### AnchorHook.sol (`src/AnchorHook.sol`)

The Uniswap v4 hook registered with flags `0x05C0` (BEFORE_SWAP | AFTER_SWAP | AFTER_ADD_LIQUIDITY | AFTER_REMOVE_LIQUIDITY):

- **`setProfile(mode, profitTargetBps, minConfidence, vaultStrategy)`** — stores the LP's risk configuration
- **`afterAddLiquidity(sender, key, params, delta, hookData)`** — records position on liquidity addition; decodes optional 128-byte hookData to set profile atomically
- **`afterRemoveLiquidity(sender, key, params, delta, hookData)`** — deletes position on removal
- **`claimProfit(key, lp)`** — computes fee growth, applies profit target split, sends surplus to vault
- **`rebalanceRange(key, lp, newTickLower, newTickUpper)`** — onlySentry; narrows the tick range
- **`beforeSwap/afterSwap`** — tracks current tick per pool for accurate range calculations
- **`getPositionSummary(lp, poolId)`** — returns tick range, liquidity, entry tick, latest tick, last rebalance block

### ProtectionVault.sol (`src/ProtectionVault.sol`)

- **`deposit(lp, amount, token, strategy)`** — onlyHook; secures funds per-LP
- **`withdraw(shares)`** — LP redeems their secured funds
- **`allBalances(lp)`** — returns (stableBalance, growthShares) for the frontend
- **`setStrategy(s)`** — LP switches between Stable/Growth/Recursive

### RiskOracle.sol (`src/RiskOracle.sol`)

- **`updateRisk(poolId, score, confidence)`** — onlyRelayer; publishes AI risk data
- **`getRisk(poolId)`** — returns (score, confidence, updatedAt)
- **`isStale(poolId)`** — returns true if last update > 10 minutes ago
- **`setRelayer(relayer, active)`** — owner manages authorized relayers

### SentryRSC.sol (`src/SentryRSC.sol`)

Deployed on **Reactive Network Lasna** (chain ID 5318007):

- **`subscribe(key)`** — LP opts into automated protection, stores PoolKey
- **`unsubscribe(poolId)`** — LP opts out
- **`react(poolId, score, confidence)`** — entry point for Reactive Network runtime; iterates subscribers and triggers defense
- **`isSubscribed(lp, poolId)`** / **`subscriberCount(poolId)`** — view functions
- **`minConfidence`** — global minimum confidence (default 50%) to avoid false positives
- **`narrowingBps`** — configurable narrowing factor (default 2000 = 20% cut per side)

---

## Tech Stack

| Layer            | Technology                             |
| ---------------- | -------------------------------------- |
| Smart Contracts  | Solidity 0.8.26, Foundry, OpenZeppelin |
| L1               | Unichain Sepolia (chain ID 1301)       |
| Reactive Network | Lasna testnet (chain ID 5318007)       |
| DEX              | Uniswap v4 (PoolManager)               |
| Frontend         | Next.js, wagmi v3, viem, React         |
| Cross-chain      | Reactive Network event subscription    |

---

## Local Development

```bash
# Smart contracts
cd smart-contract
forge build
forge test

# Deployment (Unichain Sepolia)
forge script script/Deploy.s.sol --rpc-url $UNICHAIN_SEPOLIA_RPC_URL --broadcast

# Wire SentryRSC address into AnchorHook
forge script script/Interact.s.sol --rpc-url $UNICHAIN_SEPOLIA_RPC_URL --broadcast

# Frontend
cd anchor-dapp
npm install
npm run dev
```
