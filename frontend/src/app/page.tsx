import VotingDapp from '@/components/voting/VotingDapp'

export default function Home() {
  // Affichage accessible à tous : pas de condition sur la connexion du wallet.
  return <VotingDapp />
}
