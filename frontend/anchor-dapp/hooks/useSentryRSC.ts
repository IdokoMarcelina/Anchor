import { useCallback, useMemo } from 'react'
import { usePublicClient } from 'wagmi'
import { encodeFunctionData, toHex } from 'viem'
import { sentryRscAbi, SENTRY_RSC, POOL_ID, HOOK_ADDRESS } from '@/constants/abi'

declare global {
  interface Window { ethereum?: import('viem').EIP1193Provider }
}

const POOL_KEY = {
  currency0: '0x6604BE38d89F3198131cFe0AAd18047a679914dD' as `0x${string}`,
  currency1: '0xeBa0DbA653486b946E27869f32c6bCfc0d6D1a79' as `0x${string}`,
  fee: 3000,
  tickSpacing: 60,
  hooks: HOOK_ADDRESS,
} as const

const RSC_CHAIN_ID = toHex(5318007) // 0x5120F7

interface UseSentryRscOptions {
  userAddress?: `0x${string}`
}

export function useSentryRSC({ userAddress }: UseSentryRscOptions) {
  const readAll = useCallback(async () => {
    const { createPublicClient, http } = await import('viem')
    const { reactiveLasna } = await import('@/config/wagmi')
    const publicClient = createPublicClient({
      chain: reactiveLasna,
      transport: http(),
    })
    if (!userAddress) return { isSubscribed: false, subscriberCount: 0n }
    const [isSubscribed, subscriberCount] = await Promise.all([
      publicClient.readContract({
        address: SENTRY_RSC,
        abi: sentryRscAbi,
        functionName: 'isSubscribed',
        args: [userAddress, POOL_ID],
      }).catch((e) => { console.debug('[useSentryRSC] isSubscribed error:', e); return false }),
      publicClient.readContract({
        address: SENTRY_RSC,
        abi: sentryRscAbi,
        functionName: 'subscriberCount',
        args: [POOL_ID],
      }).catch((e) => { console.debug('[useSentryRSC] subscriberCount error:', e); return 0n }),
    ])
    return { isSubscribed: isSubscribed as boolean, subscriberCount: subscriberCount as bigint }
  }, [userAddress])

  const sendTx = useCallback(async (fnName: 'subscribe' | 'unsubscribe', fnArgs: readonly unknown[]) => {
    if (!userAddress) throw new Error('Wallet not connected')
    const eth = window.ethereum
    if (!eth) throw new Error('MetaMask not detected')

    const data = encodeFunctionData({ abi: sentryRscAbi, functionName: fnName, args: fnArgs as any })

    const txHash = await eth.request({
      method: 'eth_sendTransaction',
      params: [{
        from: userAddress,
        to: SENTRY_RSC,
        data,
        chainId: RSC_CHAIN_ID,
        maxPriorityFeePerGas: '0x2540BE400',  // 10 gwei
        maxFeePerGas: '0x174876E800',         // 100 gwei
      }],
    }) as `0x${string}`
    return txHash
  }, [userAddress])

  const subscribe = useCallback(() => sendTx('subscribe', [POOL_KEY] as const), [sendTx])
  const unsubscribe = useCallback(() => sendTx('unsubscribe', [POOL_ID] as const), [sendTx])

  return useMemo(() => ({ readAll, subscribe, unsubscribe }), [readAll, subscribe, unsubscribe])
}
