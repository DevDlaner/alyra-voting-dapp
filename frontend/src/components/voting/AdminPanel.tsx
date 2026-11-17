'use client'

import { useState, type FormEvent } from 'react'
import { isAddress, zeroAddress } from 'viem'
import type { VotingWriteAction } from '@/hooks/write/useVotingActions'

const nextAction: Record<number, { name: VotingWriteAction; label: string }> = {
  0: { name: 'startProposalsRegistering', label: 'Ouvrir les propositions' },
  1: { name: 'endProposalsRegistering', label: 'Fermer les propositions' },
  2: { name: 'startVotingSession', label: 'Ouvrir les votes' },
  3: { name: 'endVotingSession', label: 'Fermer les votes' },
  4: { name: 'tallyVotes', label: 'Finaliser le dépouillement' },
}

type Props = {
  status?: number
  isOwner: boolean
  disabled: boolean
  onWrite: (name: VotingWriteAction, args?: readonly unknown[]) => Promise<boolean>
}

export default function AdminPanel({ status, isOwner, disabled, onWrite }: Props) {
  const [newVoter, setNewVoter] = useState('')
  if (!isOwner) return null

  const next = status === undefined ? undefined : nextAction[status]
  const validAddress = isAddress(newVoter) && newVoter.toLowerCase() !== zeroAddress

  async function registerVoter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!validAddress) return
    const success = await onWrite('addVoter', [newVoter])
    if (success) setNewVoter('')
  }

  return (
    <section className="panel">
      <div className="panel-heading">
        <h2>Administration</h2>
        <span className="tag">Administrateur</span>
      </div>
      {status === 0 && (
        <form onSubmit={registerVoter} className="form-block">
          <label htmlFor="voter-address">Ajouter un électeur à la liste blanche</label>
          <div className="form-inline">
            <input id="voter-address" value={newVoter} onChange={(event) => setNewVoter(event.target.value.trim())}
              placeholder="0x…" spellCheck={false} autoComplete="off" />
            <button type="submit" disabled={disabled || !validAddress}>Inscrire</button>
          </div>
          {newVoter && !validAddress && <p className="hint error">Adresse Ethereum invalide ou nulle.</p>}
        </form>
      )}
      {next ? (
        <div className="form-block">
          <p className="hint">Le passage à l’étape suivante est définitif.</p>
          <button disabled={disabled} onClick={() => void onWrite(next.name)}>{next.label}</button>
        </div>
      ) : <p className="hint">Le scrutin est terminé.</p>}
    </section>
  )
}
