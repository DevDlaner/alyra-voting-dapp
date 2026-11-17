// SPDX-License-Identifier: MIT

pragma solidity 0.8.34;
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title Voting
 * @notice Système de vote à liste blanche, piloté par un administrateur.
 * @dev Les étapes suivent l'ordre défini par WorkflowStatus. Un électeur peut
 *      voter une seule fois. Les votes et leurs résultats sont publics sur la
 *      blockchain : il ne s'agit pas d'un scrutin secret.
 */
contract Voting is Ownable {
    /// @notice ID de la proposition en tête (provisoire jusqu'à VotesTallied).
    /// @dev Vaut 0 en l'absence de votes pour une proposition. GENESIS
    ///      représente l'abstention, qui ne peut jamais gagner. En cas
    ///      d'égalité entre propositions, le plus petit ID non nul gagne.
    uint public winningProposalID;

    /// @notice Nombre maximal de propositions qu'un électeur peut déposer.
    /// @dev La proposition GENESIS n'entre pas dans ce quota.
    uint8 public constant MAX_PROPOSALS_PER_VOTER = 10;
    /// @notice Taille maximale d'une description, exprimée en octets UTF-8.
    /// @dev Cette limite contrôle le coût de stockage des propositions.
    uint256 public constant MAX_PROPOSAL_BYTES = 256;

    /// @notice Informations conservées pour chaque adresse d'électeur.
    struct Voter {
        bool isRegistered;
        bool hasVoted;
        uint votedProposalId;
    }

    /// @notice Proposition soumise au vote et nombre de voix recueillies.
    struct Proposal {
        string description;
        uint voteCount;
    }

    /// @notice Étapes successives d'un scrutin, de l'inscription au dépouillement.
    enum WorkflowStatus {
        RegisteringVoters,
        ProposalsRegistrationStarted,
        ProposalsRegistrationEnded,
        VotingSessionStarted,
        VotingSessionEnded,
        VotesTallied
    }

    /// @notice Étape actuelle du processus de vote.
    WorkflowStatus public workflowStatus;
    /// @dev Tableau des propositions ; GENESIS est à l'index 0 après ouverture.
    Proposal[] proposalsArray;
    /// @dev Informations des électeurs indexées par adresse.
    mapping(address => Voter) voters;

    /// @notice Nombre de propositions déposées par chaque électeur.
    /// @dev Le compteur évite de parcourir la liste des propositions.
    mapping(address => uint8) public proposalCountByVoter;

    /**
     * @notice Un électeur a été inscrit sur la liste blanche.
     * @param voterAddress Adresse de l'électeur inscrit.
     */
    event VoterRegistered(address voterAddress);
    /**
     * @notice L'administrateur a fait évoluer le scrutin vers une autre étape.
     * @param previousStatus Étape précédente.
     * @param newStatus Nouvelle étape.
     */
    event WorkflowStatusChange(
        WorkflowStatus previousStatus,
        WorkflowStatus newStatus
    );
    /**
     * @notice Une nouvelle proposition a été ajoutée.
     * @param proposalId ID de la nouvelle proposition.
     */
    event ProposalRegistered(uint proposalId);
    /**
     * @notice Un électeur a enregistré son vote.
     * @param voter Adresse de l'électeur.
     * @param proposalId ID de la proposition choisie (0 = abstention).
     */
    event Voted(address voter, uint proposalId);

    /// @notice Désigne le compte qui déploie le contrat comme administrateur.
    constructor() Ownable(msg.sender) {}

    /// @dev Restreint l'appel aux adresses présentes sur la liste blanche.
    modifier onlyVoters() {
        require(voters[msg.sender].isRegistered, "You're not a voter");
        _;
    }

    // ::::::::::::: GETTERS ::::::::::::: //

    /**
     * @notice Consulte les informations d'une adresse d'électeur.
     * @dev Seul un électeur inscrit peut appeler cette fonction, mais il peut
     *      consulter toute adresse, même non inscrite.
     * @param _addr Adresse à consulter.
     * @return Informations d'inscription et de vote de cette adresse.
     */
    function getVoter(
        address _addr
    ) external view onlyVoters returns (Voter memory) {
        return voters[_addr];
    }

    /**
     * @notice Consulte une proposition et son nombre de votes.
     * @dev Accessible à tous, y compris avant la fin du scrutin. Un ID hors
     *      limites provoque une erreur d'accès au tableau.
     * @param _id ID de la proposition à consulter (0 = GENESIS).
     * @return Description de la proposition et nombre de votes reçus.
     */
    function getOneProposal(
        uint _id
    ) external view returns (Proposal memory) {
        return proposalsArray[_id];
    }

    /**
     * @notice Retourne le nombre total de propositions enregistrées.
     * @dev Inclut GENESIS dès l'ouverture des propositions ; utile pour
     *      parcourir les propositions depuis le frontend.
     * @return Nombre de propositions.
     */
    function getProposalsCount() external view returns (uint256) {
        return proposalsArray.length;
    }

    /**
     * @notice Vérifie publiquement si une adresse est inscrite sur la liste blanche.
     * @param _addr Adresse à vérifier.
     * @return Vrai si l'adresse est inscrite, faux sinon.
     */
    function isVoterRegistered(address _addr) external view returns (bool) {
        return voters[_addr].isRegistered;
    }

    // ::::::::::::: REGISTRATION ::::::::::::: //

    /**
     * @notice Ajoute une adresse à la liste blanche des électeurs.
     * @dev Réservé à l'administrateur pendant RegisteringVoters. Rejette
     *      l'adresse zéro et les inscriptions en double.
     * @param _addr Adresse Ethereum de l'électeur à inscrire.
     */
    function addVoter(address _addr) external onlyOwner {
        require(
            workflowStatus == WorkflowStatus.RegisteringVoters,
            "Voters registration is not open yet"
        );
        require(_addr != address(0), "Invalid voter address");
        require(voters[_addr].isRegistered != true, "Already registered");

        voters[_addr].isRegistered = true;
        emit VoterRegistered(_addr);
    }

    // ::::::::::::: PROPOSAL ::::::::::::: //

    /**
     * @notice Enregistre une proposition de l'électeur connecté.
     * @dev Autorisé uniquement pendant ProposalsRegistrationStarted.
     *      Description non vide, limitée à 256 octets UTF-8 ; maximum
     *      10 propositions par électeur afin de limiter le spam.
     * @param _desc Description textuelle de la proposition.
     */
    function addProposal(string calldata _desc) external onlyVoters {
        require(
            workflowStatus == WorkflowStatus.ProposalsRegistrationStarted,
            "Proposals are not allowed yet"
        );
        uint256 descriptionLength = bytes(_desc).length;
        require(descriptionLength != 0, "Vous ne pouvez pas ne rien proposer");
        require(descriptionLength <= MAX_PROPOSAL_BYTES, "Proposal description too long");

        require(
            proposalCountByVoter[msg.sender] < MAX_PROPOSALS_PER_VOTER,
            "Proposal limit reached"
        );
        proposalCountByVoter[msg.sender]++;

        proposalsArray.push(Proposal({description: _desc, voteCount: 0}));
        emit ProposalRegistered(proposalsArray.length - 1);
    }

    // ::::::::::::: VOTE ::::::::::::: //

    /**
     * @notice Vote pour une proposition ; l'ID 0 correspond à l'abstention.
     * @dev Une seule voix par électeur pendant VotingSessionStarted.
     *      Met à jour le gagnant provisoire à chaque vote, en temps constant,
     *      afin d'éviter une boucle coûteuse lors du dépouillement.
     *      GENESIS (ID 0) comptabilise les abstentions, sans participer au
     *      classement. En cas d'égalité entre propositions, le plus petit
     *      ID non nul l'emporte.
     * @param _id Identifiant de la proposition choisie.
     */
    function setVote(uint _id) external onlyVoters {
        require(
            workflowStatus == WorkflowStatus.VotingSessionStarted,
            "Voting session havent started yet"
        );
        require(voters[msg.sender].hasVoted != true, "You have already voted");
        require(_id < proposalsArray.length, "Proposal not found");

        voters[msg.sender].votedProposalId = _id;
        voters[msg.sender].hasVoted = true;
        proposalsArray[_id].voteCount++;

        // Une abstention est comptabilisée, mais ne peut pas gagner.
        // L'ID 0 est la sentinelle « aucune proposition en tête ».
        if (_id != 0) {
            uint256 newVoteCount = proposalsArray[_id].voteCount;
            uint256 winnerVoteCount = proposalsArray[winningProposalID].voteCount;
            if (
                winningProposalID == 0 ||
                newVoteCount > winnerVoteCount ||
                (newVoteCount == winnerVoteCount && _id < winningProposalID)
            ) {
                winningProposalID = _id;
            }
        }

        emit Voted(msg.sender, _id);
    }

    // ::::::::::::: STATE ::::::::::::: //

    /**
     * @notice Ouvre la période de dépôt des propositions.
     * @dev Réservé à l'administrateur depuis RegisteringVoters.
     *      Ajoute automatiquement GENESIS (ID 0), le choix d'abstention.
     */
    function startProposalsRegistering() external onlyOwner {
        require(
            workflowStatus == WorkflowStatus.RegisteringVoters,
            "Registering proposals cant be started now"
        );
        workflowStatus = WorkflowStatus.ProposalsRegistrationStarted;

        Proposal memory proposal;
        proposal.description = "GENESIS";
        proposalsArray.push(proposal);

        emit WorkflowStatusChange(
            WorkflowStatus.RegisteringVoters,
            WorkflowStatus.ProposalsRegistrationStarted
        );
    }

    /**
     * @notice Termine la période de dépôt des propositions.
     * @dev Réservé à l'administrateur ; permet ensuite d'ouvrir les votes.
     */
    function endProposalsRegistering() external onlyOwner {
        require(
            workflowStatus == WorkflowStatus.ProposalsRegistrationStarted,
            "Registering proposals havent started yet"
        );
        workflowStatus = WorkflowStatus.ProposalsRegistrationEnded;
        emit WorkflowStatusChange(
            WorkflowStatus.ProposalsRegistrationStarted,
            WorkflowStatus.ProposalsRegistrationEnded
        );
    }

    /**
     * @notice Ouvre la session de vote des électeurs inscrits.
     * @dev Réservé à l'administrateur après la fin des propositions.
     */
    function startVotingSession() external onlyOwner {
        require(
            workflowStatus == WorkflowStatus.ProposalsRegistrationEnded,
            "Registering proposals phase is not finished"
        );
        workflowStatus = WorkflowStatus.VotingSessionStarted;
        emit WorkflowStatusChange(
            WorkflowStatus.ProposalsRegistrationEnded,
            WorkflowStatus.VotingSessionStarted
        );
    }

    /**
     * @notice Ferme la session de vote.
     * @dev Réservé à l'administrateur. Aucun nouveau vote n'est alors accepté.
     */
    function endVotingSession() external onlyOwner {
        require(
            workflowStatus == WorkflowStatus.VotingSessionStarted,
            "Voting session havent started yet"
        );
        workflowStatus = WorkflowStatus.VotingSessionEnded;
        emit WorkflowStatusChange(
            WorkflowStatus.VotingSessionStarted,
            WorkflowStatus.VotingSessionEnded
        );
    }

    /**
     * @notice Finalise le dépouillement et rend le résultat définitif.
     * @dev Réservé à l'administrateur après VotingSessionEnded.
     *      Le gagnant est déjà maintenu à jour par setVote() : aucune boucle
     *      sur les propositions, évitant un déni de service par dépassement
     *      de gas lors du dépouillement. Sans vote, l'ID gagnant reste 0.
     */
    function tallyVotes() external onlyOwner {
        require(
            workflowStatus == WorkflowStatus.VotingSessionEnded,
            "Current status is not voting session ended"
        );
        workflowStatus = WorkflowStatus.VotesTallied;
        emit WorkflowStatusChange(
            WorkflowStatus.VotingSessionEnded,
            WorkflowStatus.VotesTallied
        );
    }
}
