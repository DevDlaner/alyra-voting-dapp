'use client'

import { PROPOSALS_PER_PAGE, type VotingProposal } from '@/hooks/read/useVotingData'

type Props = {
  status?: number
  proposals: VotingProposal[]
  total: number
  page: number
  onPageChange: (page: number) => void
  loading: boolean
  winnerId?: bigint
  winner?: { description: string; voteCount: bigint }
  showScores: boolean
  canVote: boolean
  hasVoted: boolean
  votedId?: bigint
  busy: boolean
  onVote: (id: number) => void
}

export default function ResultsPanel({
  status, proposals, total, page, onPageChange, loading, winnerId, winner,
  showScores, canVote, hasVoted, votedId, busy, onVote,
}: Props) {
  const pageCount = Math.ceil(total / PROPOSALS_PER_PAGE)
  const isFinal = status === 5
  const hasWinner = winnerId !== undefined && winnerId !== 0n && (winner?.voteCount ?? 0n) > 0n
  const showWinner = showScores && status !== undefined && status >= 3

  return (
    <section className="panel">
      <div className="panel-heading">
        <h2>{status === 5 ? 'Résultats du scrutin' : showScores ? 'Propositions et scores' : 'Propositions'}</h2>
        <span className="tag">{Math.max(0, total - 1)} proposition{total - 1 > 1 ? 's' : ''}</span>
      </div>

      {total > 0 && showWinner && (
        <div className="winner">
          <span className="hint">{isFinal ? 'Résultat définitif' : 'Suivi provisoire (administrateur)'}</span>
          <strong>
            {hasWinner
              ? `#${winnerId.toString()} · ${winner?.description ?? 'Chargement…'}`
              : isFinal ? 'Aucune proposition élue' : 'Aucune proposition en tête'}
          </strong>
          {hasWinner && <span>{winner?.voteCount.toString()} voix</span>}
          {!hasWinner && (winner?.voteCount ?? 0n) > 0n && <span>{winner?.voteCount.toString()} abstention(s)</span>}
          {!isFinal && <p className="hint">Ces informations sont masquées aux électeurs jusqu’au dépouillement.</p>}
        </div>
      )}

      {total === 0 && <p className="hint">Les propositions apparaîtront à l’ouverture de leur enregistrement.</p>}
      {loading && <p className="hint">Chargement des propositions…</p>}
      <div className="proposal-list">
        {proposals.map((proposal) => (
          <article className="proposal" key={proposal.id}>
            <div className="proposal-content">
              <span className="proposal-id">#{proposal.id}</span>
              <div>
                <strong>{proposal.id === 0 ? 'Abstention (GENESIS)' : proposal.description}</strong>
                {proposal.id === 0 && <p className="hint">Choisir GENESIS revient à s’abstenir.</p>}
                {showScores && <p className="hint">{proposal.voteCount.toString()} voix</p>}
              </div>
            </div>
            {status === 3 && (
              <button className="secondary" disabled={!canVote || hasVoted || busy}
                onClick={() => onVote(proposal.id)}>
                {hasVoted && votedId === BigInt(proposal.id) ? 'Ton vote ✓' : 'Voter'}
              </button>
            )}
          </article>
        ))}
      </div>
      {status === 3 && !canVote && !hasVoted && <p className="hint">Connecte un wallet inscrit sur la liste blanche et utilise le bon réseau pour voter.</p>}
      {status === 3 && hasVoted && <p className="hint">Ton vote a été enregistré. Il n’est pas modifiable.</p>}
      {pageCount > 1 && (
        <div className="pagination">
          <button className="secondary" disabled={page <= 0} onClick={() => onPageChange(page - 1)}>Précédent</button>
          <span className="hint">Page {page + 1} / {pageCount}</span>
          <button className="secondary" disabled={page >= pageCount - 1} onClick={() => onPageChange(page + 1)}>Suivant</button>
        </div>
      )}
    </section>
  )
}
