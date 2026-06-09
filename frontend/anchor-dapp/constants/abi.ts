// ── Contract Addresses — Unichain Sepolia (Chain ID 1301) ─────────────────────

export const HOOK_ADDRESS    = '0x13BD89b43F84331EfEB932b0a39C8BB8c5f305C0' as `0x${string}`;
export const VAULT_ADDRESS   = '0xAdD88a475fF5227D745CB535D0a6B14F5f2e52ea' as `0x${string}`;
export const ORACLE_ADDRESS  = '0x723F2cD671D8923d2F9F7FC50606d0751f9A3715' as `0x${string}`;
export const MOCK_WETH       = '0xeBa0DbA653486b946E27869f32c6bCfc0d6D1a79' as `0x${string}`;
export const MOCK_USDC       = '0x6604BE38d89F3198131cFe0AAd18047a679914dD' as `0x${string}`;
export const POOL_MANAGER    = '0x00B036B58a818B1BC34d502D3fE730Db729e62AC' as `0x${string}`;
export const SENTRY_RSC      = '0x203B377f9a23aA9B18d34eB0047D40d7f37e2674' as `0x${string}`;
export const POOL_ID = '0xa3f1bc1997569926e8f4298aedca6eeac92ecf11049f359a21df7ed1c42324b2' as `0x${string}`;

// ── ABIs ──────────────────────────────────────────────────────────────────────

export const anchorHookAbi = [
  {
    name: 'getProfile',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'lp', type: 'address' }],
    outputs: [
      {
        name: '',
        type: 'tuple',
        components: [
          { name: 'mode', type: 'uint8' },
          { name: 'profitTargetBps', type: 'uint256' },
          { name: 'minConfidence', type: 'uint8' },
          { name: 'vaultStrategy', type: 'uint8' },
        ],
      },
    ],
  },
  {
    name: 'setProfile',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'mode', type: 'uint8' },
      { name: 'profitTargetBps', type: 'uint256' },
      { name: 'minConfidence', type: 'uint8' },
      { name: 'vaultStrategy', type: 'uint8' },
    ],
    outputs: [],
  },
  {
    name: 'getPositionSummary',
    type: 'function',
    stateMutability: 'view',
    inputs: [
      { name: 'lp', type: 'address' },
      { name: 'poolId', type: 'bytes32' },
    ],
    outputs: [
      { name: 'tickLower', type: 'int24' },
      { name: 'tickUpper', type: 'int24' },
      { name: 'liquidity', type: 'uint128' },
      { name: 'entryTick', type: 'int24' },
      { name: 'latestTick', type: 'int24' },
      { name: 'lastRebalanceBlock', type: 'uint256' },
    ],
  },
  {
    name: 'claimProfit',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      {
        name: 'key',
        type: 'tuple',
        components: [
          { name: 'currency0', type: 'address' },
          { name: 'currency1', type: 'address' },
          { name: 'fee', type: 'uint24' },
          { name: 'tickSpacing', type: 'int24' },
          { name: 'hooks', type: 'address' },
        ],
      },
      { name: 'lp', type: 'address' },
    ],
    outputs: [],
  },
  {
    name: 'currentTick',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'poolId', type: 'bytes32' }],
    outputs: [{ name: '', type: 'int24' }],
  },
  {
    name: 'ProfileSet',
    type: 'event',
    inputs: [
      { name: 'lp', type: 'address', indexed: true },
      { name: 'mode', type: 'uint8', indexed: false },
      { name: 'profitTargetBps', type: 'uint256', indexed: false },
    ],
  },
  {
    name: 'ProfitAnchored',
    type: 'event',
    inputs: [
      { name: 'lp', type: 'address', indexed: true },
      { name: 'poolId', type: 'bytes32', indexed: true },
      { name: 'amount', type: 'uint256', indexed: false },
      { name: 'token', type: 'address', indexed: false },
    ],
  },
  {
    name: 'RangeRebalanced',
    type: 'event',
    inputs: [
      { name: 'lp', type: 'address', indexed: true },
      { name: 'poolId', type: 'bytes32', indexed: true },
      { name: 'newTickLower', type: 'int24', indexed: false },
      { name: 'newTickUpper', type: 'int24', indexed: false },
    ],
  },
] as const;

// ── ProtectionVault ABI ───────────────────────────────────────────────────────

export const vaultAbi = [
  {
    name: 'allBalances',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'lp', type: 'address' }],
    outputs: [
      { name: 'stableBalance', type: 'uint256' },
      { name: 'growthShares', type: 'uint256' },
    ],
  },
  {
    name: 'totalSecured',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'lp', type: 'address' }],
    outputs: [{ name: 'value', type: 'uint256' }],
  },
  {
    name: 'strategy',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'lp', type: 'address' }],
    outputs: [{ name: '', type: 'uint8' }],
  },
  {
    name: 'setStrategy',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [{ name: 's', type: 'uint8' }],
    outputs: [],
  },
  {
    name: 'withdraw',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'shares', type: 'uint256' }],
    outputs: [{ name: 'amount', type: 'uint256' }],
  },
  {
    name: 'Deposited',
    type: 'event',
    inputs: [
      { name: 'lp', type: 'address', indexed: true },
      { name: 'amount', type: 'uint256', indexed: false },
      { name: 'shares', type: 'uint256', indexed: false },
      { name: 'strategy', type: 'uint8', indexed: false },
    ],
  },
  {
    name: 'Withdrawn',
    type: 'event',
    inputs: [
      { name: 'lp', type: 'address', indexed: true },
      { name: 'shares', type: 'uint256', indexed: false },
      { name: 'amount', type: 'uint256', indexed: false },
    ],
  },
] as const;

// ── MockERC20 ABI ─────────────────────────────────────────────────────────────

export const mockErc20Abi = [
  {
    name: 'mint',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'to', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [],
  },
  {
    name: 'balanceOf',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    name: 'decimals',
    type: 'function',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'uint8' }],
  },
] as const;

// ── RiskOracle ABI ────────────────────────────────────────────────────────────

export const riskOracleAbi = [
  {
    name: 'getRisk',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'poolId', type: 'bytes32' }],
    outputs: [
      { name: 'score', type: 'uint8' },
      { name: 'confidence', type: 'uint8' },
      { name: 'updatedAt', type: 'uint256' },
    ],
  },
  {
    name: 'isStale',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'poolId', type: 'bytes32' }],
    outputs: [{ name: '', type: 'bool' }],
  },
  {
    name: 'updateRisk',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'poolId', type: 'bytes32' },
      { name: 'score', type: 'uint8' },
      { name: 'confidence', type: 'uint8' }
    ],
    outputs: [],
  },
  {
    name: 'RiskUpdated',
    type: 'event',
    inputs: [
      { name: 'poolId', type: 'bytes32', indexed: true },
      { name: 'score', type: 'uint8', indexed: false },
      { name: 'confidence', type: 'uint8', indexed: false },
      { name: 'timestamp', type: 'uint256', indexed: false },
    ],
  },
] as const;

// ── SentryRSC ABI (Reactive Lasna) ──────────────────────────────────────────

const poolKeyComponents = [
  { name: 'currency0', type: 'address' },
  { name: 'currency1', type: 'address' },
  { name: 'fee', type: 'uint24' },
  { name: 'tickSpacing', type: 'int24' },
  { name: 'hooks', type: 'address' },
] as const;

export const sentryRscAbi = [
  {
    name: 'isSubscribed',
    type: 'function',
    stateMutability: 'view',
    inputs: [
      { name: 'lp', type: 'address' },
      { name: 'poolId', type: 'bytes32' },
    ],
    outputs: [{ name: '', type: 'bool' }],
  },
  {
    name: 'subscriberCount',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'poolId', type: 'bytes32' }],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    name: 'narrowingBps',
    type: 'function',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    name: 'minConfidence',
    type: 'function',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'uint8' }],
  },
  {
    name: 'subscribe',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'key', type: 'tuple', components: poolKeyComponents },
    ],
    outputs: [],
  },
  {
    name: 'unsubscribe',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'poolId', type: 'bytes32' }],
    outputs: [],
  },
  {
    name: 'Subscribed',
    type: 'event',
    inputs: [
      { name: 'lp', type: 'address', indexed: true },
      { name: 'poolId', type: 'bytes32', indexed: true },
    ],
  },
  {
    name: 'Unsubscribed',
    type: 'event',
    inputs: [
      { name: 'lp', type: 'address', indexed: true },
      { name: 'poolId', type: 'bytes32', indexed: true },
    ],
  },
  {
    name: 'DefenseTriggered',
    type: 'event',
    inputs: [
      { name: 'lp', type: 'address', indexed: true },
      { name: 'poolId', type: 'bytes32', indexed: true },
      { name: 'score', type: 'uint8', indexed: false },
      { name: 'newLower', type: 'int24', indexed: false },
      { name: 'newUpper', type: 'int24', indexed: false },
    ],
  },
] as const;
