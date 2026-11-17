'use client'

import { useState, type FormEvent } from 'react'
import type { VotingWriteAction } from '@/hooks/write/useVotingActions'

type Props = {
  status?: number
  isRegistered: boolean
  quota: number
  disabled: boolean
  onWrite: (name: VotingWriteAction, args?: readonly unknown[]) => Promise<boolean>
}

export default function ProposalPanel({ status, isRegistered, quota, disabled, onWrite }: Props) {
  const [description, setDescription] = useState('')
  const bytes = new TextEncoder().encode(description).length
  const isOpen = status === 1 && isRegistered
  const isValid = bytes > 0 && bytes <= 256 && quota < 10

  async function addProposal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!isOpen || !isValid) return
    const success = await onWrite('addProposal', [description])
    if (success) setDescription('')
  }

  if (!isOpen) return null
  return (
    <section className="panel">
      <h2>Nouvelle proposition</h2>
      <form onSubmit={addProposal} className="form-block">
        <label htmlFor="proposal-description">Ta proposition</label>
        <textarea id="proposal-description" value={description} rows={3}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Décris brièvement ta proposition…" />
        <div className="form-footer">
          <span className={bytes > 256 ? 'hint error' : 'hint'}>{bytes}/256 octets · {quota}/10 propositions</span>
          <button type="submit" disabled={disabled || !isValid}>Ajouter</button>
        </div>
      </form>
    </section>
  )
}
