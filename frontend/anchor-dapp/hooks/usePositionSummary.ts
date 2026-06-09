import { useReadContract } from 'wagmi';
import { useMemo } from 'react';
import { HOOK_ADDRESS, POOL_ID, anchorHookAbi } from '@/constants/abi';

/**
 * Reads the on-chain position summary for a given LP from AnchorHook.
 * Returns parsed tick range, liquidity, entryTick, latestTick, and lastRebalanceBlock.
 */
export function usePositionSummary({ userAddress }: { userAddress?: `0x${string}` }) {
  const { data: posData, refetch: refetchPosition } = useReadContract({
    address: HOOK_ADDRESS,
    abi: anchorHookAbi,
    functionName: 'getPositionSummary',
    args: userAddress ? [userAddress, POOL_ID] : undefined,
    query: { enabled: !!userAddress },
  });

  const position = useMemo(() => {
    if (!posData) return null;

    // wagmi may return named keys or tuple indices — handle both
    const tickLower: number =
      typeof (posData as any).tickLower === 'number'
        ? (posData as any).tickLower
        : Number(posData[0]);

    const tickUpper: number =
      typeof (posData as any).tickUpper === 'number'
        ? (posData as any).tickUpper
        : Number(posData[1]);

    const liquidity: number =
      typeof (posData as any).liquidity === 'bigint'
        ? Number((posData as any).liquidity)
        : typeof posData[2] === 'bigint'
          ? Number(posData[2])
          : Number(posData[2]);

    const entryTick: number =
      typeof (posData as any).entryTick === 'number'
        ? (posData as any).entryTick
        : Number(posData[3]);

    const latestTick: number =
      typeof (posData as any).latestTick === 'number'
        ? (posData as any).latestTick
        : Number(posData[4]);

    const lastRebalanceBlock: number =
      typeof (posData as any).lastRebalanceBlock === 'bigint'
        ? Number((posData as any).lastRebalanceBlock)
        : Number(posData[5]);

    // Position is active if liquidity > 0
    const active = liquidity > 0;

    return {
      active,
      tickLower,
      tickUpper,
      liquidity,
      entryTick,
      latestTick,
      lastRebalanceBlock,
    };
  }, [
    posData?.[0], posData?.[1], posData?.[2],
    posData?.[3], posData?.[4], posData?.[5],
  ]);

  return {
    position,
    refetchPosition,
  };
}
