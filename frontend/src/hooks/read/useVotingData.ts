'use client'

import { useQuery } from '@tanstack/react-query'
import { usePublicClient, useReadContract } from 'wagmi'
import type { Address } from 'viem'
import { CONTRACT_ABI, getContractAddress } from '@/config'

export type VotingProposal = {
  id: number
  description: string
  voteCount: bigint
}

export const WORKFLOW_LABELS = [
  'Inscription des électeurs',
  'Dépôt des propositions',
  'Dépôt des propositions terminé',
  'Vote en cours',
  'Vote terminé',
  'Résultat définitif',
] as const

export const PROPOSALS_PER_PAGE = 20

export function useVotingData(chainId: number, walletAddress?: Address, page = 0) {
  const contractAddress = getContractAddress(chainId)
  const publicClient = usePublicClient({ chainId })
  const common = { address: contractAddress, chainId, abi: CONTRACT_ABI } as const
  const periodic = { enabled: Boolean(contractAddress), refetchInterval: 6000 } as const

  // Étape et rôle consultables sans accès aux propositions.
  // Ce filtrage est un choix d'interface ; les données on-chain restent publiques.
  const workflow = useReadContract({ ...common, functionName: 'workflowStatus', query: periodic })
  const owner = useReadContract({ ...common, functionName: 'owner', query: periodic })
  const hasWallet = Boolean(walletAddress && contractAddress)
  const registered = useReadContract({
    ...common,
    functionName: 'isVoterRegistered',
    args: [walletAddress ?? '0x0000000000000000000000000000000000000000'],
    query: { enabled: hasWallet, refetchInterval: 6000 },
  })
  const voter = useReadContract({
    ...common,
    // getVoter est protège par onlyVoters : l'eth_call doit utiliser
    // l'adresse connectée comme msg.sender, et pas l'adresse par défaut du RPC.
    account: walletAddress,
    functionName: 'getVoter',
    args: [walletAddress ?? '0x0000000000000000000000000000000000000000'],
    query: { enabled: hasWallet && registered.data === true, refetchInterval: 6000 },
  })
  const status = workflow.data === undefined ? undefined : Number(workflow.data)
  const isOwner = Boolean(walletAddress && owner.data && walletAddress.toLowerCase() === owner.data.toLowerCase())
  const canSeeProposals = status === 5 || Boolean(hasWallet && (isOwner || registered.data === true))
  const canSeeScores = status === 5 || Boolean(hasWallet && isOwner)

  // Évite même de lancer les lectures de détail pour les visiteurs avant le résultat.
  const count = useReadContract({
    ...common,
    functionName: 'getProposalsCount',
    query: { enabled: Boolean(contractAddress && canSeeProposals), refetchInterval: 6000 },
  })
  const winner = useReadContract({
    ...common,
    functionName: 'winningProposalID',
    query: { enabled: Boolean(contractAddress && canSeeScores), refetchInterval: 6000 },
  })
  const proposalQuota = useReadContract({
    ...common,
    functionName: 'proposalCountByVoter',
    args: [walletAddress ?? '0x0000000000000000000000000000000000000000'],
    query: { enabled: hasWallet, refetchInterval: 6000 },
  })

  const total = Number(count.data ?? 0n)
  const first = page * PROPOSALS_PER_PAGE
  const last = Math.min(first + PROPOSALS_PER_PAGE, total)

  // Pagination : évite de lancer des milliers d'appels RPC d'un coup.
  const proposals = useQuery<VotingProposal[]>({
    queryKey: ['voting', 'proposals', chainId, contractAddress, first, last],
    enabled: Boolean(canSeeProposals && publicClient && contractAddress && count.data !== undefined && first < total),
    refetchInterval: 6000,
    queryFn: async () => {
      if (!publicClient || !contractAddress) throw new Error('Réseau indisponible')
      const ids = Array.from({ length: last - first }, (_, i) => first + i)
      return Promise.all(ids.map(async (id) => {
        const result = await publicClient.readContract({
          address: contractAddress,
          abi: CONTRACT_ABI,
          functionName: 'getOneProposal',
          args: [BigInt(id)],
        })
        return { id, description: result.description, voteCount: result.voteCount }
      }))
    },
  })

  const winningProposal = useReadContract({
    ...common,
    functionName: 'getOneProposal',
    args: [winner.data ?? 0n],
    query: { enabled: Boolean(contractAddress && canSeeScores && total > 0 && winner.data !== undefined), refetchInterval: 6000 },
  })

  return {
    contractAddress,
    status,
    canSeeProposals,
    canSeeScores,
    isOwner,
    roleLoading: hasWallet && (owner.data === undefined || registered.data === undefined),
    owner: owner.data,
    total,
    winningId: winner.data,
    winningProposal: winningProposal.data,
    isRegistered: registered.data === true,
    voter: voter.data,
    voterError: registered.data === true ? voter.error : null,
    proposalQuota: Number(proposalQuota.data ?? 0),
    proposals: proposals.data ?? [],
    isLoading: workflow.isPending || owner.isPending || (canSeeProposals && count.isPending),
    isProposalsLoading: proposals.isPending && first < total,
    error: workflow.error || owner.error || (canSeeProposals && (count.error || proposals.error)) || (canSeeScores && winningProposal.error) || null,
  }
}
