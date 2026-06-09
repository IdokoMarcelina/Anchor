import { useReadContract } from 'wagmi';
import { useMemo } from 'react';
import { ORACLE_ADDRESS, POOL_ID, riskOracleAbi } from '@/constants/abi';

/**
 * Reads the current risk score from the on-chain RiskOracle contract.
 * Returns parsed score, confidence, updatedAt, and isStale — polls automatically via wagmi.
 */
export function useRiskOracle() {
  // ── getRisk(poolId) → (score, confidence, updatedAt) ────────────────────
  const { data: riskData, refetch: refetchRisk } = useReadContract({
    address: ORACLE_ADDRESS,
    abi: riskOracleAbi,
    functionName: 'getRisk',
    args: [POOL_ID],
  });

  // ── isStale(poolId) → bool ──────────────────────────────────────────────
  const { data: staleData, refetch: refetchStale } = useReadContract({
    address: ORACLE_ADDRESS,
    abi: riskOracleAbi,
    functionName: 'isStale',
    args: [POOL_ID],
  });

  const risk = useMemo(() => {
    if (!riskData) return null;

    // wagmi may return named keys or tuple indices — handle both
    const rawScore: number =
      typeof (riskData as any).score === 'number'
        ? (riskData as any).score
        : typeof riskData[0] === 'number'
          ? riskData[0]
          : Number(riskData[0]);

    const rawConfidence: number =
      typeof (riskData as any).confidence === 'number'
        ? (riskData as any).confidence
        : typeof riskData[1] === 'number'
          ? riskData[1]
          : Number(riskData[1]);

    const rawUpdatedAt: bigint =
      typeof (riskData as any).updatedAt === 'bigint'
        ? (riskData as any).updatedAt
        : typeof riskData[2] === 'bigint'
          ? riskData[2]
          : BigInt(riskData[2]);

    return {
      score: rawScore,
      confidence: rawConfidence,
      updatedAt: new Date(Number(rawUpdatedAt) * 1000),
      isStale: staleData ?? false,
    };
  }, [
    riskData?.[0], riskData?.[1], riskData?.[2],
    staleData,
  ]);

  const refetchAll = async () => {
    await Promise.all([refetchRisk(), refetchStale()]);
  };

  return {
    risk,
    refetchRisk: refetchAll,
  };
}
