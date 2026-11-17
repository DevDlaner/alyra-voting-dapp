'use client'
import { type BaseError } from 'wagmi'
import { useState } from 'react'
import { useBlockchainCalls } from '@/hooks/blockchainCalls'
import Events from './Events'

const SimpleStorage = () => {   

    const [inputNumber, setInputNumber] = useState("");
    const { contractAddress, events, eventsError, hash, errorWrite, isPendingWrite, myNumberFromContract, errorRead, isPendingRead, isConfirming, isConfirmed, setNumber } = useBlockchainCalls()

    if (!contractAddress) return <div>Aucune adresse de contrat valide configurée pour ce réseau. Vérifiez les variables d’environnement du front-end.</div>

    if (isPendingRead) return <div>Loading...</div>

    if (errorRead)
    return (
      <div>
        Error: {(errorRead as unknown as BaseError).shortMessage || errorRead.message}
      </div>
    )

    return (
        <div>
            Le nombre sur la blockchain : {myNumberFromContract?.toString()}
            <div>
                <input
                    type="number"
                    aria-label="Nouveau nombre"
                    placeholder="Saisir un nombre"
                    className="rounded border border-gray-400 bg-white px-3 py-2 text-gray-900 placeholder:text-gray-500 focus:outline-2 focus:outline-blue-500"
                    onChange={(e) => setInputNumber(e.target.value)}
                />
                <button className="ml-2 rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50" disabled={isPendingWrite} onClick={() => setNumber(inputNumber)}>Valider</button>
            </div>
            <Events events={events} />
            {eventsError && <div>Impossible de charger les événements du contrat.</div>}
            {hash && <div>Transaction Hash: {hash}</div>}
            {isConfirming && <div>Waiting for confirmation...</div>}
            {isConfirmed && <div>Transaction confirmed.</div>}
            {errorWrite && (
                <div>Error: {(errorWrite as unknown as BaseError).shortMessage || errorWrite.message}</div>
            )}
        </div>
    )
}

export default SimpleStorage
