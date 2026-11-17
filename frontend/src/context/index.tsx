'use client'

import { wagmiAdapter, projectId, networks } from '@/config'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createAppKit } from '@reown/appkit/react'
import { hardhat, sepolia } from '@reown/appkit/networks'
import React, { useEffect, type ReactNode } from 'react'
import { cookieToInitialState, useConnection, WagmiProvider, type Config } from 'wagmi'

// Set up queryClient
const queryClient = new QueryClient()

if (!projectId) {
  throw new Error('Project ID is not defined')
}

// Set up metadata
const metadata = {
  name: 'Alyra Voting DApp',
  description: 'Vote décentralisé - projet Alyra',
  url: typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000',
  icons: ['https://avatars.githubusercontent.com/u/179229932']
}

// Create the modal
const appKit = createAppKit({
  adapters: [wagmiAdapter],
  projectId,
  networks,
  defaultNetwork: process.env.NEXT_PUBLIC_SEPOLIA_CONTRACT_ADDRESS ? sepolia : hardhat,
  metadata: metadata,
  features: {
    analytics: false
  }
})

function SyncLocalBalance() {
  const { address, chainId, isConnected } = useConnection()

  useEffect(() => {
    if (isConnected && address && (chainId === hardhat.id || chainId === sepolia.id)) {
      appKit.ready().then(() => appKit.updateNativeBalance(address, chainId, 'eip155')).catch((error) => {
        console.warn('Impossible de synchroniser le solde Hardhat avec Reown :', error)
      })
    }
  }, [address, chainId, isConnected])

  return null
}

function ContextProvider({ children, cookies }: { children: ReactNode; cookies: string | null }) {
  const initialState = cookieToInitialState(wagmiAdapter.wagmiConfig as Config, cookies)

  return (
    <WagmiProvider config={wagmiAdapter.wagmiConfig as Config} initialState={initialState}>
      <QueryClientProvider client={queryClient}>
        <SyncLocalBalance />
        {children}
      </QueryClientProvider>
    </WagmiProvider>
  )
}

export default ContextProvider
