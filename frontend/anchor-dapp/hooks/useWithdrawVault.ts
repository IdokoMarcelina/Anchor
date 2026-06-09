import { useWriteContract, useReadContract } from 'wagmi';
import { formatUnits } from 'viem';
import {
  VAULT_ADDRESS,
  vaultAbi,
} from '@/constants/abi';

interface UseWithdrawVaultOptions {
  userAddress?: `0x${string}`;
  onSuccess?: (txHash: string, amount: number) => void;
  onError?: (error: Error) => void;
}

export function useWithdrawVault({ userAddress, onSuccess, onError }: UseWithdrawVaultOptions) {
  const { writeContractAsync, isPending } = useWriteContract();

  const { data: vaultBalances, refetch: refetchVault } = useReadContract({
    address: VAULT_ADDRESS,
    abi: vaultAbi,
    functionName: 'allBalances',
    args: userAddress ? [userAddress] : undefined,
    query: { enabled: !!userAddress },
  });

  const { data: totalSecuredRaw, refetch: refetchTotal } = useReadContract({
    address: VAULT_ADDRESS,
    abi: vaultAbi,
    functionName: 'totalSecured',
    args: userAddress ? [userAddress] : undefined,
    query: { enabled: !!userAddress },
  });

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
  const growthShares  = rawGrowth  != null ? parseFloat(formatUnits(rawGrowth, 6)) : 0;
  const totalSecuredUsd = totalSecuredRaw != null
    ? parseFloat(formatUnits(totalSecuredRaw as bigint, 6))
    : 0;

  const totalShares: bigint = BigInt(rawStable ?? 0) + BigInt(rawGrowth ?? 0);

  const withdraw = async (amountUsd?: number) => {
    if (!userAddress) throw new Error('Wallet not connected');
    if (totalShares === BigInt(0)) throw new Error('No vault balance to withdraw');

    try {
      const sharesToWithdraw: bigint = amountUsd && totalSecuredUsd > 0
        ? BigInt(Math.floor((amountUsd / totalSecuredUsd) * Number(totalShares)))
        : totalShares;

      if (sharesToWithdraw === BigInt(0)) throw new Error('Amount too small');

      const txHash = await writeContractAsync({
        address: VAULT_ADDRESS,
        abi: vaultAbi,
        functionName: 'withdraw',
        args: [sharesToWithdraw],
      });

      await Promise.all([refetchVault(), refetchTotal()]);
      onSuccess?.(txHash, amountUsd ?? totalSecuredUsd);
      return txHash;
    } catch (err) {
      onError?.(err as Error);
      throw err;
    }
  };

  const refetchAll = async () => {
    await Promise.all([refetchVault(), refetchTotal()]);
  };

  return {
    withdraw,
    isPending,
    stableBalance,
    growthShares,
    totalSecuredUsd,
    totalShares,
    refetchAll,
  };
}