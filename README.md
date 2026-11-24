# Alyra Voting DApp

Application décentralisée de vote réalisée dans le cadre de la formation **Alyra**.

Le projet associe un **smart contract Solidity** à une interface **Next.js**. Un administrateur organise un scrutin, inscrit les électeurs sur une liste blanche, ouvre la phase de propositions puis la phase de vote, et publie les résultats définitifs. Les électeurs participent avec leur wallet Ethereum.

> **Un contrat = un scrutin.** Les étapes sont définitives : pour organiser un nouveau vote, il faut déployer une nouvelle instance du contrat.

## TODO — Vérifications et améliorations

Le projet est fonctionnel en local et dispose de 60 tests Solidity validés. Les points suivants restent à examiner après le déploiement initial.

### Sécurité et dépendances

- [ ] Analyser les **19 vulnérabilités npm signalées** (7 modérées, 12 élevées), notamment dans les dépendances Reown, Coinbase et Zod.
- [ ] Vérifier les mises à jour compatibles et corriger les vulnérabilités sans introduire de régressions.
- [ ] Examiner les avertissements de build et les éventuelles dépendances inutilisées.
- [ ] Améliorer la gestion des erreurs de transactions et la lisibilité des messages affichés.

### Déploiement et connexion des wallets

- [ ] Vérifier à nouveau l'**avertissement de sécurité MetaMask** concernant le domaine Vercel. Sa cause exacte n'a pas été déterminée.
- [ ] Tester complètement la connexion MetaMask / Reown depuis la version publique hébergée sur Vercel.
- [ ] Valider un scrutin complet sur **Sepolia**, avec plusieurs comptes et différents rôles.
- [ ] Vérifier les changements de compte et de réseau, ainsi que la déconnexion et la reconnexion du wallet.

### Interface et évolutions

- [ ] Vérifier les affichages et permissions selon les rôles et les étapes du scrutin, notamment sur mobile.
- [ ] Compléter les tests d'intégration du frontend.
- [ ] Étudier la gestion de plusieurs scrutins, par exemple avec une factory de contrats, afin d'éviter un déploiement manuel pour chaque vote.

**Note :** les restrictions de visibilité appliquées dans l'interface ne constituent pas une confidentialité des données sur la blockchain. Les votes et les transactions restent consultables on-chain.

## Démonstration et déploiement

| Ressource                       | Accès                                                                                                 |
| ------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Application en ligne (Vercel)   | [Ouvrir la DApp](https://alyra-voting-dapp-gamma.vercel.app)                                          |
| Vidéo de démonstration (~7 min) | **https://drive.google.com/file/d/1ZYXLg3_ZBJ9v1d6uTeaVvYMBQtr8OWzM/view?usp=sharing**                |
| Réseau public                   | **Sepolia** (une fois le contrat déployé)                                                             |
| Contrat sur Sepolia             | [Voir sur Etherscan](https://sepolia.etherscan.io/address/0x0a16449Bb3006633019632085cDf3471d7B45446) |

La démonstration locale utilise une blockchain Hardhat et plusieurs comptes de test pour illustrer les rôles et les étapes du scrutin.

## Fonctionnalités

- Inscription d'électeurs sur une **liste blanche**, réservée à l'administrateur.
- Dépôt de propositions par les électeurs inscrits.
- **Un seul vote par électeur**, non modifiable après validation.
- Possibilité de voter pour une proposition ou de choisir **GENESIS (abstention)**.
- Progression contrôlée à travers les différentes étapes du scrutin.
- Consultation des résultats définitifs **sans wallet connecté**.
- Affichage adapté au rôle, au réseau et à la phase du scrutin.
- Messages de confirmation et explications des erreurs de contrat lorsque disponibles.
- Interface responsive à thème sombre ; liste des propositions paginée.

### Rôles et visibilité

| Utilisateur          | Avant le dépouillement                                                | Après le dépouillement       |
| -------------------- | --------------------------------------------------------------------- | ---------------------------- |
| Visiteur sans wallet | Étape du scrutin ; rôle « Visiteur »                                  | Résultats définitifs publics |
| Wallet non inscrit   | Étape du scrutin ; rôle « Non inscrit »                               | Résultats définitifs publics |
| Électeur inscrit     | Propositions et actions autorisées selon l'étape ; **scores masqués** | Résultats définitifs         |
| Administrateur       | Gestion des étapes, propositions et **scores provisoires**            | Résultats définitifs         |

**Choix de conception lié à l'énoncé :** la consigne indique que « tout le monde » doit pouvoir consulter les résultats. Elle est interprétée ici comme un accès public **après le dépouillement**, y compris sans inscription ni connexion. L'accès aux propositions avant la clôture est réservé, dans l'interface, aux électeurs inscrits et à l'administrateur.

Pendant le vote, **les scores provisoires ne sont pas affichés aux électeurs**, afin de ne pas influencer leur choix. L'administrateur peut les suivre.

**Limite importante :** il s'agit d'une **restriction d'affichage dans la DApp**, et non d'un mécanisme de confidentialité on-chain. Les propositions, les comptes de votes et les transactions peuvent être consultés directement via la blockchain/RPC. Ce système n'implémente **ni vote secret ni anonymat**.

### Cycle de vie du scrutin

Le contrat impose six états successifs :

1. `RegisteringVoters` : l'administrateur inscrit les électeurs.
2. `ProposalsRegistrationStarted` : les électeurs inscrits peuvent déposer des propositions.
3. `ProposalsRegistrationEnded` : le dépôt est fermé.
4. `VotingSessionStarted` : les électeurs inscrits votent.
5. `VotingSessionEnded` : le vote est fermé.
6. `VotesTallied` : le résultat est définitif et publiquement affiché.

Seul le propriétaire du contrat peut faire évoluer les étapes. **Il est administrateur, mais n'est pas automatiquement électeur** : s'il veut proposer ou voter, il doit inscrire sa propre adresse pendant la première étape.

### Abstention et départage des votes

La proposition système **GENESIS (identifiant `0`)** est créée automatiquement à l'ouverture des propositions : elle représente une **abstention**, pas une candidature.

- Les abstentions sont comptabilisées séparément et **ne peuvent jamais remporter le scrutin**.
- Le gagnant est la proposition réelle (`ID > 0`) ayant reçu le plus de voix.
- En cas d'égalité entre propositions réelles, **le plus petit identifiant** l'emporte.
- Si aucune proposition réelle ne reçoit de vote, `winningProposalID` reste égal à `0` et l'interface affiche **« Aucune proposition élue »**.

Le gagnant provisoire est maintenu à jour **à chaque vote**, en temps constant **O(1)**. Le dépouillement ne parcourt pas toutes les propositions, ce qui évite un risque de dépassement de gas lié à une boucle sur un nombre important de propositions.

### Protections et limites du contrat

Les règles suivantes sont vérifiées par Solidity, indépendamment de l'interface :

- Liste blanche obligatoire pour proposer et voter ; interdiction des votes multiples.
- Inscription impossible d'une adresse nulle ou déjà enregistrée.
- **10 propositions maximum par électeur**.
- Description de proposition non vide et limitée à **256 octets UTF-8** (et non 256 caractères Unicode).
- Étapes non contournables et actions administrateur réservées au propriétaire.
- Événements pour les inscriptions, propositions, votes et changements de phase.

L'interface pré-simule les transactions lorsque c'est possible afin d'afficher un message d'erreur compréhensible avant l'envoi au wallet. **Le contrat reste la source de vérité** : masquer un bouton ne constitue pas une mesure de sécurité.

## Technologies

| Partie                            | Technologies                                    |
| --------------------------------- | ----------------------------------------------- |
| Smart contract                    | Solidity **0.8.34**, OpenZeppelin `Ownable`     |
| Développement et tests blockchain | Hardhat **3**, Hardhat Ignition, Mocha / Ethers |
| Frontend                          | Next.js **16**, React **19**, TypeScript        |
| Web3                              | Wagmi, Viem, Reown AppKit                       |
| Données et affichage              | TanStack Query, CSS responsive                  |
| Hébergement frontend              | Vercel                                          |
| Réseau de démonstration public    | Ethereum Sepolia                                |

Les appels de lecture du contrat sont centralisés dans `frontend/src/hooks/read/` ; les écritures et transactions dans `frontend/src/hooks/write/`.

## Structure du dépôt

```text
alyra-voting-dapp/
├── backend/
│   ├── contracts/
│   │   └── Voting.sol
│   ├── test/
│   │   └── Voting.ts
│   ├── ignition/
│   │   └── modules/
│   │       └── Voting.ts
│   └── hardhat.config.ts
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   ├── components/voting/
│   │   ├── config/
│   │   ├── context/
│   │   └── hooks/
│   │       ├── read/
│   │       └── write/
│   └── .env.example
└── README.md
```

Le backend et le frontend disposent chacun de leur propre `package.json` ; les commandes `npm` s'exécutent donc **dans le sous-dossier concerné**, et non à la racine.

## Installation et lancement local

**Prérequis :** Node.js et npm, un wallet EVM (par exemple MetaMask) et un **Project ID Reown** disponible sur [Reown Dashboard](https://dashboard.reown.com/).

### 1. Installer les dépendances

Depuis la racine du dépôt :

```powershell
cd backend
npm install
cd ../frontend
npm install
```

### 2. Démarrer la blockchain locale

Dans un **premier terminal**, depuis `backend/` :

```powershell
npx hardhat node
```

Conserver ce terminal ouvert. Le nœud local utilise par défaut `http://127.0.0.1:8545` (chain ID **31337**).

Dans un **deuxième terminal**, toujours depuis `backend/` :

```powershell
npx hardhat ignition deploy ignition/modules/Voting.ts --network localhost
```

Copier l'adresse du contrat `VotingModule#Voting` affichée après le déploiement.

### 3. Configurer le frontend

Dans `frontend/`, créer le fichier `.env.local` à partir de `.env.example` :

```powershell
Copy-Item .env.example .env.local
```

Renseigner les variables suivantes :

```dotenv
NEXT_PUBLIC_PROJECT_ID=VOTRE_PROJECT_ID_REOWN
NEXT_PUBLIC_HARDHAT_CONTRACT_ADDRESS=0x_ADRESSE_DU_CONTRAT_LOCAL
```

Les valeurs ci-dessus sont **des exemples à remplacer**. Le `.env.local` est propre à chaque machine et ne doit pas être versionné.

### 4. Démarrer l'interface

Dans un **troisième terminal**, depuis `frontend/` :

```powershell
npm run dev
```

Ouvrir **http://localhost:3000**. Configurer le wallet sur le réseau Hardhat local (`http://127.0.0.1:8545`, ID `31337`) et importer les comptes de test affichés par `npx hardhat node` si nécessaire.

Le **compte Hardhat #0**, utilisé pour le déploiement local par défaut, est administrateur ; les autres comptes peuvent être inscrits comme électeurs.

### Recommencer un scrutin en local

Les données et étapes du scrutin **ne sont pas réinitialisables** dans une instance du contrat. Pour repartir à zéro **sans arrêter le nœud**, déployer une nouvelle instance avec un identifiant Ignition inédit :

```powershell
npx hardhat ignition deploy ignition/modules/Voting.ts --network localhost --deployment-id voting-local-v2
```

Utiliser `v3`, `v4`, etc. si l'identifiant est déjà employé. Remplacer l'adresse dans `frontend/.env.local`, puis **redémarrer Next.js**. Les scrutins précédents restent dans leurs contrats respectifs.

## Tests et contrôles qualité

### Tests du smart contract

Dans `backend/` :

```powershell
npx hardhat test
```

**Résultat obtenu lors de la validation : 60 tests réussis sur 60.**

Les tests couvrent notamment : les permissions administrateur et électeur, les transitions du workflow, l'inscription, les propositions, le vote unique, les événements, les limites de taille et de quantité, les égalités, l'abstention GENESIS, les cas sans gagnant et des scénarios de votes pseudo-aléatoires.

### Contrôles du frontend

Dans `frontend/` :

```powershell
npm run lint
npm run build
```

Des tests manuels ont également été effectués avec plusieurs wallets Hardhat : inscription, dépôt de propositions, vote, contrôle des rôles, abstention et publication des résultats.

## Déploiement sur Sepolia et Vercel

### Contrat sur Sepolia

Le réseau `sepolia` est configuré dans `backend/hardhat.config.ts` avec les variables Hardhat **`SEPOLIA_RPC_URL`** et **`SEPOLIA_PRIVATE_KEY`**. Elles doivent être configurées dans l'environnement sécurisé du backend ; **ne jamais publier une clé privée dans Git ou dans une variable `NEXT_PUBLIC_*`**.

Depuis `backend/` :

```powershell
npx hardhat ignition deploy ignition/modules/Voting.ts --network sepolia
```

Conserver l'adresse déployée pour la configuration du frontend et pour le lien vers l'explorateur Sepolia : `https://sepolia.etherscan.io/address/ADRESSE_DU_CONTRAT`.

### Frontend sur Vercel

Importer le dépôt GitHub dans Vercel et configurer :

- **Root Directory :** `frontend`
- **Framework :** Next.js
- **`NEXT_PUBLIC_PROJECT_ID` :** identifiant du projet Reown
- **`NEXT_PUBLIC_SEPOLIA_CONTRACT_ADDRESS` :** adresse du contrat réellement déployé sur Sepolia
- **`NEXT_PUBLIC_SEPOLIA_RPC_URL` :** URL RPC Sepolia publique, si nécessaire

Vérifier si le projet Reown demande d'autoriser le domaine de déploiement.

Lorsqu'une adresse de contrat Sepolia est configurée, l'application utilise **Sepolia par défaut** pour les lectures publiques. Le RPC Hardhat local (`127.0.0.1:8545`) ne permet pas à des visiteurs externes d'utiliser une DApp hébergée sur Vercel.

## Choix d'architecture et pistes d'évolution

**Scrutin unique :** un contrat gère un seul cycle de vote, pour conserver des règles simples et un historique figé. Une application de production pourrait introduire une **factory** déployant un contrat distinct pour chaque nouveau scrutin, ou un gestionnaire multi-scrutins.

**Transparence plutôt que secret :** les résultats définitifs sont accessibles à tous dans la DApp. Les informations visibles avant la clôture dépendent du rôle, mais les données on-chain restent publiques. Un véritable vote secret nécessiterait un protocole spécifique, absent de ce projet.

**Abstention explicite :** GENESIS représente le choix de ne soutenir aucune proposition ; les abstentions sont comptées sans pouvoir élire GENESIS.

**Gestion du gas :** plafond de propositions et calcul incrémental du gagnant pour éviter un dépouillement coûteux.

**Dépendances :** un contrôle `npm audit --omit=dev` réalisé pendant le développement a signalé des alertes de sécurité transitives, notamment autour de **Zod** via Reown/Coinbase. Les mises à jour majeures n'ont pas été forcées au risque de casser la compatibilité. Cet élément demande un suivi et une nouvelle vérification avant tout usage en production réelle.

## Utilisation de l'IA

Le projet a été développé avec l'**assistance de ChatGPT** pour certaines propositions d'implémentation, corrections, documentation et améliorations de l'interface. Les choix fonctionnels, les adaptations au sujet, les essais multi-wallets et la validation locale ont été réalisés dans le cadre du travail sur l'exercice Alyra.

---

**Projet pédagogique — réseau de test.** Ce dépôt illustre un workflow de vote sur blockchain ; il ne constitue pas une solution prête pour une élection exigeant anonymat, secret du vote ou garanties réglementaires.
