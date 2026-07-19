# MPP Esport

Pronostics esport (Valorant, League of Legends, CS2) inspiré de l'app Mon Petit Prono : pronostique le score de série de chaque match, gagne des points selon ta cote personnelle, et grimpe au classement.

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- PostgreSQL + Prisma
- NextAuth (credentials email/mot de passe)

## Démarrer en local

1. Copier `.env` et renseigner `DATABASE_URL` (PostgreSQL) et `AUTH_SECRET`.
2. Installer les dépendances : `npm install`
3. Appliquer les migrations : `npx prisma migrate dev`
4. Peupler la base avec des données de démo : `npx prisma db seed`
5. Lancer le serveur de dev : `npm run dev`

Un compte de démonstration est créé par le seed : `demo@mpp.gg` / `password123`.

## Fonctionnement des pronostics

- Chaque joueur reçoit une **cote** personnalisée par match.
- **Score de série exact** (ex. 2-1 sur un BO3) → cote + bonus de 20 points.
- **Bon vainqueur** mais mauvais score → gain de la cote.
- **Mauvais vainqueur** → 0 point.
- Un bonus **x2** est activable par match pour doubler les points gagnés.
