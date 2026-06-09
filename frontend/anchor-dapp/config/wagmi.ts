import { http, createConfig } from 'wagmi'
import { injected } from 'wagmi/connectors'
import { defineChain } from 'viem'

export const unichainSepolia = defineChain({
  id: 1301,
  name: 'Unichain Sepolia',
  nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://sepolia.unichain.org'] },
  },
  blockExplorers: {
    default: { name: 'Blockscout', url: 'https://unichain-sepolia.blockscout.com' },
  },
})

export const reactiveLasna = defineChain({
  id: 5318007,
  name: 'Reactive Lasna',
  nativeCurrency: { name: 'LASNA', symbol: 'LASNA', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://lasna-rpc.rnk.dev'] },
  },
  blockExplorers: {
    default: { name: 'Reactscan', url: 'https://lasna.reactscan.net' },
  },
})

export const WALLETCONNECT_PROJECT_ID = '06e0cf2d7f02fa946131e8a9895d7018'

export const config = createConfig({
  chains: [unichainSepolia, reactiveLasna],
  connectors: [injected()],
  transports: {
    [unichainSepolia.id]: http(),
    [reactiveLasna.id]: http(),
  },
})
