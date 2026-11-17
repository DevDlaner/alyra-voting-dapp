import { cookieStorage, createStorage, getBalance, http } from '@wagmi/core'
import { WagmiAdapter } from '@reown/appkit-adapter-wagmi'
import { hardhat, mainnet, sepolia } from '@reown/appkit/networks'
import { formatUnits, isAddress, type Address } from 'viem'

// Get projectId from https://dashboard.reown.com
export const projectId = process.env.NEXT_PUBLIC_PROJECT_ID

if (!projectId) {
  throw new Error('NEXT_PUBLIC_PROJECT_ID est manquant. Ajoutez votre Project ID Reown dans frontend/.env.local, puis redémarrez le serveur.')
}

// Set up the chosen networks that already have a Reown RPC endpoint. You can add your own networks if you want to use them with Reown.
export const networks: [typeof hardhat, typeof sepolia] = [hardhat, sepolia]

//Set up the Wagmi Adapter (Config)
export const wagmiAdapter = new WagmiAdapter({
  storage: createStorage({
    storage: cookieStorage
  }),
  ssr: true,
  projectId,
  networks,
  transports: { [hardhat.id]: http('http://127.0.0.1:8545') }
})

// AppKit 1.8.24 expects Wagmi's former `formatted` field, removed in Wagmi 3.
// Apply it to the configured networks until the adapter supports Wagmi 3.
const originalGetBalance = wagmiAdapter.getBalance.bind(wagmiAdapter)
wagmiAdapter.getBalance = async (params) => {
  const chainId = Number(params.chainId)
  if (!networks.some((network) => network.id === chainId) || !params.address) {
    return originalGetBalance(params)
  }
  const balance = await getBalance(wagmiAdapter.wagmiConfig, {
    address: params.address as `0x${string}`,
    chainId
  })
  return { balance: formatUnits(balance.value, balance.decimals), symbol: balance.symbol }
}

export const config = wagmiAdapter.wagmiConfig

export function getContractAddress(chainId: number | undefined): Address | undefined {
  const addresses: Record<number, string | undefined> = {
    [hardhat.id]: process.env.NEXT_PUBLIC_HARDHAT_CONTRACT_ADDRESS,
    [sepolia.id]: process.env.NEXT_PUBLIC_SEPOLIA_CONTRACT_ADDRESS,
    [mainnet.id]: process.env.NEXT_PUBLIC_MAINNET_CONTRACT_ADDRESS,
  }

  const address = chainId === undefined ? undefined : addresses[chainId]
  return address && isAddress(address) ? address : undefined
}

export const CONTRACT_ABI=[
    {
      "anonymous": false,
      "inputs": [
        {
          "indexed": true,
          "internalType": "address",
          "name": "by",
          "type": "address"
        },
        {
          "indexed": false,
          "internalType": "uint256",
          "name": "number",
          "type": "uint256"
        }
      ],
      "name": "NumberChanged",
      "type": "event"
    },
    {
      "inputs": [],
      "name": "getMyNumber",
      "outputs": [
        {
          "internalType": "uint256",
          "name": "",
          "type": "uint256"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "uint256",
          "name": "_myNumber",
          "type": "uint256"
        }
      ],
      "name": "setMyNumber",
      "outputs": [],
      "stateMutability": "nonpayable",
      "type": "function"
    }
  ]
