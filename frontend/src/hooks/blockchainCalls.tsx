'use client'

import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { parseAbiItem } from 'viem'
import { useConnection, usePublicClient, useReadContract, useWaitForTransactionReceipt, useWriteContract } from 'wagmi'
import { CONTRACT_ABI, getContractAddress } from '@/config'
import type { SimpleStorageEvent } from '@/types'

export function useBlockchainCalls() {
  const { chainId } = useConnection()
  const contractAddress = getContractAddress(chainId)
  const publicClient = usePublicClient({ chainId })

  const { data: events = [], error: eventsError } = useQuery<SimpleStorageEvent[]>({
    queryKey: ['number-changed-events', chainId, contractAddress],
    enabled: Boolean(contractAddress && publicClient),
    queryFn: async () => {
      if (!publicClient || !contractAddress) throw new Error('Réseau ou contrat indisponible')
      const logs = await publicClient.getLogs({
        address: contractAddress,
        event: parseAbiItem('event NumberChanged(address indexed by, uint256 number)'),
        fromBlock: 0n,
        toBlock: 'latest',
      })
      return logs.map((event) => ({
        by: event.args.by as string,
        number: event.args.number?.toString() || '',
      }))
    },
  })

  const { data: hash, error: errorWrite, isPending: isPendingWrite, writeContract } = useWriteContract()
  const { data: myNumberFromContract, error: errorRead, isPending: isPendingRead, refetch } = useReadContract({
    address: contractAddress,
    chainId,
    abi: CONTRACT_ABI,
    functionName: 'getMyNumber',
    query: { enabled: Boolean(contractAddress) },
  })

  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({ hash })

  useEffect(() => {
    if (isConfirmed) refetch()
  }, [isConfirmed, refetch])

  function setNumber(inputNumber: string) {
    if (!contractAddress || !chainId) return
    writeContract({
      address: contractAddress,
      chainId,
      abi: CONTRACT_ABI,
      functionName: 'setMyNumber',
      args: [inputNumber],
    })
  }

  return { contractAddress, events, eventsError, hash, errorWrite, isPendingWrite, myNumberFromContract, errorRead, isPendingRead, isConfirming, isConfirmed, setNumber }
}
