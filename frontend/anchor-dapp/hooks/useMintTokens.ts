import { useWriteContract, useReadContract } from 'wagmi';
import { parseUnits, formatUnits } from 'viem';
import { mockErc20Abi, MOCK_WETH, MOCK_USDC } from '@/constants/abi';

interface UseMintTokensOptions {
  userAddress?: `0x${string}`;
  onSuccess?: (wethTxHash: string, usdcTxHash: string) => void;
  onError?: (error: Error) => void;
}

export function useMintTokens({ userAddress, onSuccess, onError }: UseMintTokensOptions) {
  const { writeContractAsync, isPending } = useWriteContract();

  // Read live balances from chain
  const { data: wethBalance, refetch: refetchWeth } = useReadContract({
    address: MOCK_WETH,
    abi: mockErc20Abi,
    functionName: 'balanceOf',
    args: userAddress ? [userAddress] : undefined,
    query: { enabled: !!userAddress },
  });

  const { data: usdcBalance, refetch: refetchUsdc } = useReadContract({
    address: MOCK_USDC,
    abi: mockErc20Abi,
    functionName: 'balanceOf',
    args: userAddress ? [userAddress] : undefined,
    query: { enabled: !!userAddress },
  });

  const mint = async () => {
    if (!userAddress) return;

    try {
      // Mint 10 WETH (18 decimals)
      const wethTx = await writeContractAsync({
        address: MOCK_WETH,
        abi: mockErc20Abi,
        functionName: 'mint',
        args: [userAddress, parseUnits('10', 18)],
      });

      // Mint 20,000 USDC (6 decimals)
      const usdcTx = await writeContractAsync({
        address: MOCK_USDC,
        abi: mockErc20Abi,
        functionName: 'mint',
        args: [userAddress, parseUnits('20000', 6)],
      });

      // Refetch balances after mint
      await refetchWeth();
      await refetchUsdc();

      onSuccess?.(wethTx, usdcTx);
    } catch (err) {
      onError?.(err as Error);
    }
  };

  return {
    mint,
    isPending,
    wethBalance: wethBalance ? parseFloat(formatUnits(wethBalance as bigint, 18)) : 0,
    usdcBalance: usdcBalance ? parseFloat(formatUnits(usdcBalance as bigint, 6)) : 0,
    refetchBalances: async () => {
      await refetchWeth();
      await refetchUsdc();
    },
  };
}