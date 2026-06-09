import { useWriteContract, useReadContract } from 'wagmi';
import { formatUnits } from 'viem';
import {
  HOOK_ADDRESS,
  VAULT_ADDRESS,
  MOCK_WETH,
  MOCK_USDC,
  anchorHookAbi,
  vaultAbi,
  mockErc20Abi,
} from '@/constants/abi';

// ── Fixed PoolKey for the WETH/USDC pool on Unichain Sepolia ─────────────────
const POOL_KEY = {
  currency0: MOCK_WETH,
  currency1: MOCK_USDC,
  fee: 3000,
  tickSpacing: 60,
  hooks: HOOK_ADDRESS,
} as const;

interface UseClaimProfitOptions {
  userAddress?: `0x${string}`;
  onSuccess?: (txHash: string) => void;
  onError?: (error: Error) => void;
}

export function useClaimProfit({ userAddress, onSuccess, onError }: UseClaimProfitOptions) {
  const { writeContractAsync, isPending } = useWriteContract();

  // ── Read pending WETH profit in vault ──────────────────────────────────────
  const { data: vaultBalances, refetch: refetchVault } = useReadContract({
    address: VAULT_ADDRESS,
    abi: vaultAbi,
    functionName: 'allBalances',
    args: userAddress ? [userAddress] : undefined,
    query: { enabled: !!userAddress },
  });

  // ── Read WETH + USDC balances post-claim ───────────────────────────────────
  const { data: wethBalanceRaw, refetch: refetchWeth } = useReadContract({
    address: MOCK_WETH,
    abi: mockErc20Abi,
    functionName: 'balanceOf',
    args: userAddress ? [userAddress] : undefined,
    query: { enabled: !!userAddress },
  });

  const { data: usdcBalanceRaw, refetch: refetchUsdc } = useReadContract({
    address: MOCK_USDC,
    abi: mockErc20Abi,
    functionName: 'balanceOf',
    args: userAddress ? [userAddress] : undefined,
    query: { enabled: !!userAddress },
  });

  // ── Parsed vault balances ─────────────────────────────────────────────────
  // wagmi may return named keys or tuple indices depending on ABI shape — handle both
  const rawStable: bigint | undefined =
    vaultBalances == null ? undefined :
    typeof (vaultBalances as any).stableBalance === 'bigint' ? (vaultBalances as any).stableBalance :
    typeof vaultBalances[0] === 'bigint' ? vaultBalances[0] :
    undefined;

  const rawGrowth: bigint | undefined =
    vaultBalances == null ? undefined :
    typeof (vaultBalances as any).growthShares === 'bigint' ? (vaultBalances as any).growthShares :
    typeof vaultBalances[1] === 'bigint' ? vaultBalances[1] :
    undefined;

  const stableBalance = rawStable != null ? parseFloat(formatUnits(rawStable, 6)) : 0;
  const growthShares  = rawGrowth  != null ? parseFloat(formatUnits(rawGrowth,  6)) : 0;

  // ── Wallet token balances (refreshed after claim) ─────────────────────────
  const wethBalance = wethBalanceRaw
    ? parseFloat(formatUnits(wethBalanceRaw, 18))
    : 0;
  const usdcBalance = usdcBalanceRaw
    ? parseFloat(formatUnits(usdcBalanceRaw, 6))
    : 0;

  // ── claimProfit tx ────────────────────────────────────────────────────────
  const claimProfit = async () => {
    if (!userAddress) throw new Error('Wallet not connected');
    try {
      const txHash = await writeContractAsync({
        address: HOOK_ADDRESS,
        abi: anchorHookAbi,
        functionName: 'claimProfit',
        args: [POOL_KEY, userAddress],
      });

      // Refresh all balances after claim confirms
      await Promise.all([refetchVault(), refetchWeth(), refetchUsdc()]);

      onSuccess?.(txHash);
      return txHash;
    } catch (err) {
      onError?.(err as Error);
      throw err;
    }
  };

  const refetchAll = async () => {
    await Promise.all([refetchVault(), refetchWeth(), refetchUsdc()]);
  };

  return {
    claimProfit,
    isPending,
    stableBalance,
    growthShares,
    wethBalance,
    usdcBalance,
    refetchAll,
  };
}