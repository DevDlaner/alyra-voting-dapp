import type { Metadata } from 'next'
import { headers } from 'next/headers'
import ContextProvider from '@/context'
import Header from '@/components/shared/Header'
import './globals.css'

export const metadata: Metadata = {
  title: 'Voting DApp | Alyra',
  description: 'Application de vote décentralisé - exercice Alyra',
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const cookies = (await headers()).get('cookie')
  return (
    <html lang="fr">
      <body>
        <ContextProvider cookies={cookies}>
          <Header />
          {children}
        </ContextProvider>
      </body>
    </html>
  )
}
