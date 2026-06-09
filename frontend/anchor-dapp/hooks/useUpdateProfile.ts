import { useWriteContract, useReadContract } from 'wagmi';
import { useMemo } from 'react';
import { HOOK_ADDRESS, anchorHookAbi } from '@/constants/abi';
import { RiskMode, VaultStrategy, RiskModeNames, VaultStrategyNames } from '@/context/AnchorStateContext';

interface UseUpdateProfileOptions {
  userAddress?: `0x${string}`;
  onSuccess?: (txHash: string) => void;
  onError?: (error: Error) => void;
}

export function useUpdateProfile({ userAddress, onSuccess, onError }: UseUpdateProfileOptions) {
  const { writeContractAsync, isPending } = useWriteContract();

  const { data: profileData, refetch: refetchProfile } = useReadContract({
    address: HOOK_ADDRESS,
    abi: anchorHookAbi,
    functionName: 'getProfile',
    args: userAddress ? [userAddress] : undefined,
    query: { enabled: !!userAddress },
  });

  const updateProfile = async (
    mode: RiskMode,
    profitTargetBps: number,
    minConfidence: number,
    vaultStrategy: VaultStrategy,
  ) => {
    try {
      const txHash = await writeContractAsync({
        address: HOOK_ADDRESS,
        abi: anchorHookAbi,
        functionName: 'setProfile',
        args: [mode, BigInt(profitTargetBps), minConfidence, vaultStrategy],
      });
      await refetchProfile();
      onSuccess?.(txHash);
      return txHash;
    } catch (err) {
      onError?.(err as Error);
    }
  };

  // useMemo keeps the object reference stable — only changes when values change
  const chainProfile = useMemo(() => {
    if (!profileData) return null;
    return {
      mode: profileData.mode as RiskMode,
      profitTargetBps: Number(profileData.profitTargetBps),
      minConfidence: Number(profileData.minConfidence),
      vaultStrategy: profileData.vaultStrategy as VaultStrategy,
      modeLabel: RiskModeNames[profileData.mode as RiskMode],
      strategyLabel: VaultStrategyNames[profileData.vaultStrategy as VaultStrategy],
    };
  }, [
    profileData?.mode,
    profileData?.profitTargetBps,
    profileData?.minConfidence,
    profileData?.vaultStrategy,
  ]);

  return {
    updateProfile,
    isPending,
    chainProfile,
    refetchProfile,
  };
}