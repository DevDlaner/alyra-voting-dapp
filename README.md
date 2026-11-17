# Template DApp Alyra

Ce dépôt est un template complet pour les cours d'Alyra : il réunit un smart contract Solidity et une interface pour interagir avec lui sur une blockchain locale.

Le frontend utilise **Next.js**, **Wagmi** et **Viem** pour les interactions avec la blockchain, **Reown AppKit** pour la connexion des portefeuilles et **TanStack Query** pour la gestion des requêtes. Le backend utilise **Hardhat** et **Hardhat Ignition** pour développer et déployer le contrat `SimpleStorage`.

## Prérequis

- Node.js et npm installés.
- Un compte [Reown Cloud](https://dashboard.reown.com/) et un Project ID.
- Un portefeuille compatible, configuré pour accéder au réseau local Hardhat si nécessaire.

## Démarrage

Les commandes suivantes sont à lancer depuis la racine du projet. Il faut conserver le nœud Hardhat et le serveur frontend en cours d'exécution dans deux terminaux distincts.

### 1. Installer et démarrer le backend

Dans un premier terminal :

```bash
cd backend
npm install
npx hardhat node
```

Laissez ce terminal ouvert : il exécute la blockchain locale.

Dans un deuxième terminal, déployez le contrat sur ce réseau :

```bash
cd backend
npx hardhat ignition deploy ignition/modules/SimpleStorage.ts --network localhost
```

### 2. Configurer et démarrer le frontend

Créez un projet sur [Reown Cloud](https://dashboard.reown.com/) et copiez son **Project ID**. Dans `frontend`, copiez le fichier d'exemple :

```bash
cd frontend
cp .env.example .env.local
```

Remplacez la valeur dans `frontend/.env.local` par votre Project ID :

```env
NEXT_PUBLIC_PROJECT_ID=votre_project_id_reown
```

Installez ensuite les dépendances et lancez le serveur de développement :

```bash
npm install
npm run dev
```

Ouvrez [http://localhost:3000](http://localhost:3000), puis connectez votre portefeuille au réseau local Hardhat pour interagir avec le contrat. Redémarrez le serveur frontend après toute modification du fichier d'environnement.

## Adresse du contrat

L'adresse utilisée par le frontend est définie dans `frontend/src/config/index.tsx` avec l'ABI du contrat. Vérifiez qu'elle correspond à l'adresse affichée lors du déploiement ; si elle diffère, mettez à jour `CONTRACT_ADDRESS` dans ce fichier.

## Structure du projet

- `backend/` : contrat Solidity, configuration Hardhat et module de déploiement Ignition.
- `frontend/` : application Next.js et configuration des outils Web3 :
  - `src/app/` contient les pages, le layout racine et les styles globaux. Le layout enveloppe l'application dans `ContextProvider` et lui transmet les cookies pour initialiser l'état Wagmi lors du rendu côté serveur.
  - `src/context/index.tsx` initialise Reown AppKit et sa fenêtre de connexion, puis rassemble les providers de l'application : `WagmiProvider` rend la configuration et l'état du portefeuille accessibles aux composants, et `QueryClientProvider` fournit le client TanStack Query utilisé pour les requêtes.
  - `src/config/index.tsx` configure l'adaptateur Wagmi, le réseau Hardhat, le Project ID Reown ainsi que l'adresse et l'ABI du contrat.
  - `src/components/shared/` contient notamment l'en-tête, l'écran de connexion et les composants qui lisent et modifient la valeur de `SimpleStorage` et affichent ses événements.
  - `src/lib/client.ts` crée un client public Viem utilisé pour lire les événements sur le réseau Hardhat ; `src/types/` regroupe les types partagés.
