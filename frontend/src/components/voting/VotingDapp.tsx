"use client";

import { useState } from "react";
import { sepolia, hardhat } from "@reown/appkit/networks";
import { useConnection, useSwitchChain } from "wagmi";
import { defaultVotingChainId, getContractAddress } from "@/config";
import AdminPanel from "./AdminPanel";
import ProposalPanel from "./ProposalPanel";
import ResultsPanel from "./ResultsPanel";
import { useVotingData, WORKFLOW_LABELS } from "@/hooks/read/useVotingData";
import { useVotingActions } from "@/hooks/write/useVotingActions";

// Remonter les panneaux lors d'un changement de compte/réseau réinitialise
// les formulaires et les messages d'une précédente transaction.
export default function VotingDapp() {
  const { address, chainId } = useConnection();
  return (
    <VotingDappContent key={`${address ?? "visitor"}:${chainId ?? "none"}`} />
  );
}

function VotingDappContent() {
  const {
    address: walletAddress,
    chainId: walletChainId,
    isConnected,
  } = useConnection();
  const { switchChain, isPending: isSwitching } = useSwitchChain();
  const [page, setPage] = useState(0);

  // Réseau du déploiement, indépendant du wallet : indispensable pour les visiteurs.
  const chainId = defaultVotingChainId;
  const address = getContractAddress(chainId);
  const networkName =
    chainId === sepolia.id
      ? "Sepolia"
      : chainId === hardhat.id
        ? "Hardhat local"
        : String(chainId);
  const wrongNetwork = isConnected && walletChainId !== chainId;
  const data = useVotingData(chainId, walletAddress, page);
  const actions = useVotingActions(chainId, address);
  const isOwner = data.isOwner;
  const canSeeProposals =
    data.status === 5 ||
    Boolean(isConnected && !wrongNetwork && data.canSeeProposals);
  const canSeeScores =
    data.status === 5 ||
    Boolean(isConnected && !wrongNetwork && data.canSeeScores);
  const canWrite =
    Boolean(isConnected && !wrongNetwork && address) && !actions.busy;
  const hasVoted = data.voter?.hasVoted === true;
  const roleMessage = !isConnected
    ? null
    : !data.isRegistered
      ? isOwner
        ? data.status === 0
          ? "Tu es administrateur, mais pas électeur. Si tu veux aussi proposer et voter, inscris ta propre adresse avant de passer à l’étape suivante."
          : "Tu es administrateur, mais ton adresse n’a pas été inscrite à la liste blanche : tu peux gérer les étapes, pas proposer ni voter."
        : data.status === 5
          ? "Ce compte n’est pas inscrit, mais les résultats définitifs sont publics."
          : data.status === 0
            ? "Ce compte n’est pas inscrit. Seul l’administrateur peut l’ajouter pendant cette étape."
            : "Ce compte n’est pas inscrit. Les propositions sont réservées aux électeurs et à l’administrateur jusqu’au dépouillement."
      : data.status === 0
        ? "Tu es inscrit. Le dépôt des propositions et les votes ne sont pas encore ouverts."
        : data.status === 1
          ? "Le dépôt des propositions est ouvert. Le vote n’a pas encore commencé."
          : data.status === 2
            ? "Le dépôt des propositions est terminé. Le vote n’a pas encore commencé."
            : data.status === 4
              ? "Les votes sont clos. En attente du dépouillement."
              : data.status === 5
                ? "Le scrutin est terminé. Les résultats définitifs sont disponibles."
                : null;

  return (
    <main className="app-shell">
      <div className="hero">
        <div>
          <h1>Vote décentralisé</h1>
          <p className="hint">
            Projet Alyra · Liste blanche · Propositions · Vote · Résultats
            publics
          </p>
        </div>
        <span className="tag">{networkName}</span>
      </div>

      {!address ? (
        <div className="notice error">
          Adresse du contrat manquante pour {networkName}. Renseigne{" "}
          <code>
            {chainId === sepolia.id
              ? "NEXT_PUBLIC_SEPOLIA_CONTRACT_ADDRESS"
              : "NEXT_PUBLIC_HARDHAT_CONTRACT_ADDRESS"}
          </code>{" "}
          dans <code>frontend/.env.local</code> et redémarre Next.js.
        </div>
      ) : (
        <div className="contract-info">
          Contrat : <code>{address}</code>
        </div>
      )}

      {!isConnected && (
        <div className="notice">
          {data.status === 5
            ? "Le scrutin est terminé : les résultats définitifs sont accessibles à tous."
            : "Les propositions sont réservées aux comptes inscrits et à l’administrateur. Connecte ton wallet pour participer."}
        </div>
      )}
      {wrongNetwork && (
        <div className="notice error">
          Ton wallet est sur un autre réseau.
          <button
            className="secondary"
            disabled={isSwitching}
            onClick={() => switchChain({ chainId })}
          >
            {isSwitching ? "Changement…" : `Passer sur ${networkName}`}
          </button>
        </div>
      )}
      {data.error && address && (
        <div className="notice error">
          Lecture blockchain impossible : {data.error.message.slice(0, 260)}.
          Vérifie le RPC, le contrat et le réseau.
        </div>
      )}

      <div className={`summary${canSeeProposals ? "" : " summary-restricted"}`}>
        <div className="summary-item">
          <span className="hint">Étape</span>
          <strong>
            {data.status === undefined
              ? "Chargement…"
              : (WORKFLOW_LABELS[data.status] ?? "Inconnue")}
          </strong>
        </div>
        <div className="summary-item">
          <span className="hint">Ton rôle</span>
          <strong>
            {!isConnected
              ? "Visiteur"
              : data.roleLoading
                ? "Vérification…"
                : isOwner
                  ? "Administrateur"
                  : data.isRegistered
                    ? "Électeur"
                    : "Non inscrit"}
          </strong>
        </div>
        {canSeeProposals && (
          <div className="summary-item">
            <span className="hint">Propositions</span>
            <strong>{Math.max(0, data.total - 1)}</strong>
          </div>
        )}
      </div>

      {actions.feedback && (
        <div
          className={`notice${actions.feedbackError ? " error" : ""}`}
          role="status"
        >
          {actions.feedback}
          {actions.transactionHash && (
            <div className="hash">
              Tx : <code>{actions.transactionHash}</code>
            </div>
          )}
        </div>
      )}

      <div className="columns">
        <div className="left-column">
          <AdminPanel
            status={data.status}
            isOwner={isOwner}
            disabled={!canWrite}
            onWrite={actions.execute}
          />
          <ProposalPanel
            status={data.status}
            isRegistered={data.isRegistered}
            quota={data.proposalQuota}
            disabled={!canWrite}
            onWrite={actions.execute}
          />
          {data.status === 3 && data.isRegistered && (
            <div className="panel compact">
              <h2>Ton vote</h2>
              <p className={data.voterError ? "hint error" : "hint"}>
                {data.voterError
                  ? `Impossible de lire tes droits de vote : ${data.voterError.message.slice(0, 180)}`
                  : !data.voter
                    ? "Vérification de ton statut de vote…"
                    : hasVoted
                      ? `Tu as voté pour la proposition #${data.voter.votedProposalId.toString()}.`
                      : wrongNetwork
                        ? "Passe sur le réseau du contrat pour voter."
                        : "Choisis une proposition dans la liste ci-contre. Une seule voix par électeur."}
              </p>
            </div>
          )}
          {roleMessage && (
            <div className="panel compact">
              <p className="hint">{roleMessage}</p>
            </div>
          )}
        </div>

        {canSeeProposals && (
          <ResultsPanel
            status={data.status}
            proposals={data.proposals}
            total={data.total}
            page={page}
            onPageChange={setPage}
            loading={data.isProposalsLoading}
            winnerId={data.winningId}
            winner={data.winningProposal}
            showScores={canSeeScores}
            canVote={Boolean(
              canWrite && data.isRegistered && data.voter && !hasVoted,
            )}
            hasVoted={hasVoted}
            votedId={data.voter?.votedProposalId}
            busy={actions.busy}
            onVote={(id) => {
              void actions.execute("setVote", [BigInt(id)]);
            }}
          />
        )}
      </div>
      <footer className="app-footer">
        Les transactions restent consultables sur la blockchain. La DApp réserve
        l&apos;affichage des scores à l&apos;administrateur jusqu&apos;au
        dépouillement.
      </footer>
    </main>
  );
}
