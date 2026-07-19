# MPP Esport

Pronostics esport (Valorant, League of Legends, CS2) inspiré de l'app Mon Petit Prono : pronostique le score de série de chaque match, gagne des points selon la cote du camp choisi, et grimpe au classement.

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- PostgreSQL + Prisma
- NextAuth (credentials email/mot de passe)
- PandaScore (données matchs/équipes/résultats réels)

## Démarrer en local

1. Copier `.env` et renseigner `DATABASE_URL` (PostgreSQL) et `AUTH_SECRET`.
2. Installer les dépendances : `npm install`
3. Appliquer les migrations : `npx prisma migrate deploy` (ou `npx prisma db push` en environnement non interactif)
4. Peupler la base avec des données de démo : `npx prisma db seed`
5. Lancer le serveur de dev : `npm run dev`

Un compte de démonstration est créé par le seed : `demo@mpp.gg` / `password123`.

## Fonctionnement des pronostics et des cotes

Chaque équipe a un **rating Elo** (1500 par défaut pour une nouvelle équipe, mis à jour après chaque match terminé). Pour un match à venir, la probabilité de victoire de chaque équipe (formule Elo standard) est convertie en **points à la clé** : plus une équipe est outsider, plus les points rapportés en cas de victoire sont élevés ; à l'inverse, prédire le favori rapporte moins. Ces cotes sont figées à la création du match.

- **Bon vainqueur** → gain de la cote du camp qui gagne.
- **Score de série exact** (ex. 2-1 sur un BO3) → cote + bonus de 20 points.
- **Mauvais vainqueur** → 0 point.
- Un bonus **x2** est activable par match pour doubler les points gagnés.

## Synchronisation PandaScore

Les matchs/équipes/résultats réels sont importés depuis [PandaScore](https://www.pandascore.co) (plan gratuit : calendriers + résultats, 1000 requêtes/heure). PandaScore ne fournit pas de cotes en accès gratuit — c'est pourquoi les cotes sont calculées nous-mêmes via le rating Elo ci-dessus, à partir des résultats importés.

1. Créer un compte sur pandascore.co et récupérer un token dans `Settings → Tokens`.
2. Renseigner `PANDASCORE_API_TOKEN` dans `.env` (et optionnellement `SYNC_SECRET` pour protéger la route si elle est appelée par un cron externe).
3. Déclencher une synchronisation (Valorant, LoL, CS2) :

   ```bash
   curl -X POST http://localhost:3000/api/sync/pandascore \
     -H "x-sync-secret: <SYNC_SECRET si défini>"
   ```

La route importe les matchs terminés (met à jour les Elo) puis les matchs à venir (calcule leurs cotes à partir des Elo à jour). À planifier régulièrement (ex. cron toutes les heures) pour garder calendriers et résultats à jour.

> Note environnement de dev : dans ce sandbox, l'accès réseau sortant vers `api.pandascore.co` est bloqué par la politique de l'organisation — le code n'a donc pas pu être testé contre l'API réelle ici. Il a été écrit à partir de la documentation publique de PandaScore et devrait fonctionner tel quel depuis un environnement avec accès réseau normal (production, poste local, etc.).
