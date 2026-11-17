'use client'

import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useConnection, usePublicClient, useWriteContract } from 'wagmi'
import { BaseError, ContractFunctionRevertedError, type Abi, type Address } from 'viem'
import { CONTRACT_ABI } from '@/config'

export type VotingWriteAction =
  | 'addVoter'
  | 'addProposal'
  | 'setVote'
  | 'startProposalsRegistering'
  | 'endProposalsRegistering'
  | 'startVotingSession'
  | 'endVotingSession'
  | 'tallyVotes'

const errorMessages: Record<string, string> = {
  'Already registered': 'Cette adresse est déjà inscrite sur la liste blanche.',
  'Invalid voter address': 'Adresse de l’électeur invalide.',
  "You're not a voter": 'Ce compte n’est pas inscrit sur la liste blanche.',
  'You have already voted': 'Tu as déjà voté pour ce scrutin.',
  'Proposal not found': 'Cette proposition n’existe pas.',
  'Proposal limit reached': 'Tu as atteint la limite de 10 propositions.',
  'Proposal description too long': 'La proposition dépasse 256 octets UTF-8.',
  'Vous ne pouvez pas ne rien proposer': 'Saisis une proposition non vide.',
  'Voters registration is not open yet': 'La phase d’inscription des électeurs est fermée.',
  'Proposals are not allowed yet': 'Le dépôt des propositions n’est pas ouvert.',
  'Voting session havent started yet': 'La session de vote n’est pas ouverte.',
}

function explainError(error: unknown): string {
  if (error instanceof BaseError) {
    const revert = error.walk((item) => item instanceof ContractFunctionRevertedError)
    if (revert instanceof ContractFunctionRevertedError) {
      const reason = revert.reason
      if (reason) return errorMessages[reason] ?? reason
    }
    if (error.shortMessage) return error.shortMessage
  }
  return error instanceof Error ? error.message.slice(0, 220) : 'Erreur inconnue'
}

export function useVotingActions(chainId: number, contractAddress?: Address) {
  const connection = useConnection()
  const publicClient = usePublicClient({ chainId })
  const { writeContractAsync } = useWriteContract()
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [feedbackError, setFeedbackError] = useState(false)
  const [transactionHash, setTransactionHash] = useState<`0x${string}` | undefined>()

  async function execute(action: VotingWriteAction, args: readonly unknown[] = []): Promise<boolean> {
    setFeedback('')
    setFeedbackError(false)
    if (!connection.isConnected || !connection.address) {
      setFeedbackError(true)
      setFeedback('Connecte ton wallet avant cette opération.')
      return false
    }
    if (connection.chainId !== chainId) {
      setFeedbackError(true)
      setFeedback('Ton wallet est connecté au mauvais réseau.')
      return false
    }
    if (!contractAddress || !publicClient) {
      setFeedbackError(true)
      setFeedback('Adresse du contrat ou RPC indisponible.')
      return false
    }

    setBusy(true)
    setTransactionHash(undefined)
    try {
      // Pré-vérification en lecture : récupère les raisons des revert Solidity
      // avant l'envoi, sans faire estimer un gas excessif au wallet.
      await publicClient.simulateContract({
        address: contractAddress,
        abi: CONTRACT_ABI as Abi,
        account: connection.address,
        functionName: action,
        args,
      })

      // Envoi via le wallet, puis attente de la confirmation on-chain.
      // L'ABI élargie à Abi permet un dispatcher commun pour les actions.
      const hash = await writeContractAsync({
        address: contractAddress,
        abi: CONTRACT_ABI as Abi,
        chainId,
        functionName: action,
        args,
      })
      setTransactionHash(hash)
      setFeedback('Transaction envoyée, confirmation en cours…')
      const receipt = await publicClient.waitForTransactionReceipt({ hash })
      if (receipt.status !== 'success') throw new Error('La transaction a échoué sur la blockchain.')

      // Rafraîchit immédiatement les lectures Wagmi et la liste paginée.
      await queryClient.invalidateQueries()
      setFeedback('Transaction confirmée ✅')
      return true
    } catch (error) {
      setFeedbackError(true)
      setFeedback(`Échec : ${explainError(error)}`)
      return false
    } finally {
      setBusy(false)
    }
  }

  return { execute, busy, feedback, feedbackError, transactionHash }
}
