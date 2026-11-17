'use client'

import { AppKitButton } from '@reown/appkit/react'

export default function Header() {
  return (
    <header className="site-header">
      <div className="header-inner">
        <span className="site-brand">Alyra · Voting DApp</span>
        <AppKitButton />
      </div>
    </header>
  )
}
