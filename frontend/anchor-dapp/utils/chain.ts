declare global {
  interface Window { ethereum?: import('viem').EIP1193Provider }
}

export const UNICHAIN_SEPOLIA_ID = '0x515'
export const UNICHAIN_SEPOLIA_HEX = '0x515' as `0x${string}`

export async function ensureUnichainSepolia(): Promise<void> {
  const eth = window.ethereum
  if (!eth) throw new Error('MetaMask not detected')
  const current = await eth.request({ method: 'eth_chainId' }) as string
  if (current.toLowerCase() === UNICHAIN_SEPOLIA_ID) return
  try {
    await eth.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: UNICHAIN_SEPOLIA_HEX }],
    })
  } catch (e: any) {
    if (e.code === 4902) {
      await eth.request({
        method: 'wallet_addEthereumChain',
        params: [{
          chainId: UNICHAIN_SEPOLIA_HEX,
          chainName: 'Unichain Sepolia',
          nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
          rpcUrls: ['https://sepolia.unichain.org'],
          blockExplorerUrls: ['https://unichain-sepolia.blockscout.com'],
        }],
      })
    } else {
      throw e
    }
  }
}
