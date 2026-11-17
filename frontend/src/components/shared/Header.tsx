'use client';
import { AppKitButton } from '@reown/appkit/react'

export default function Header() {
    return <header className="p-5">
        <div className="flex items-center justify-between gap-4">
            <div>Logo</div>
            <AppKitButton />
        </div>
    </header>
}
