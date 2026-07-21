# Moukhadimatoul Khidma — Web

Nouvelle interface Angular premium, conçue directement sur le contrat de l'API Laravel.

## Prérequis

- Node.js 24 et npm
- API Laravel disponible sur `http://127.0.0.1:8081/api/v1`

Le projet utilise Angular 21 LTS afin de rester compatible avec la version de Node installée.

## Lancement local

Dans un premier terminal, lancer l'API :

```powershell
cd ..\moukhadimatoul-khidma-laravel-api
php artisan serve --port=8081
```

Dans un second terminal, lancer l'interface :

```powershell
cd ..\moukhadimatoul-khidma-web
npm install
npm start
```

Ouvrir ensuite `http://localhost:4200`.

Compte de développement créé par le seeder Laravel :

```text
Utilisateur : 777197482
Mot de passe : admin
```

## Vérifications

```powershell
npm test -- --watch=false
npm run build
```

Le build de production est généré dans `dist/moukhadimatoul-khidma-web/browser`.

## Architecture

- `core/auth` : session JWT, gardes et intercepteur HTTP.
- `core/api` : socle commun pour les erreurs et appels Laravel.
- `features` : écrans métier chargés à la demande.
- `layout` : navigation principale et shell responsive.
- `environments` : URL locale de l'API et URL relative `/api/v1` en production.

## Périmètre fonctionnel

Modules disponibles :

- Connexion, protection des routes, compte utilisateur et changement de mot de passe.
- Résidences, pavillons et chambres : consultation hiérarchique, création, modification, images et pagination.
- Utilisateurs et assignments : création de comptes, statuts, mots de passe, responsabilités, périodes et rotations par résidence.
- Accueillants et responsables : recherche, filtres, gestion des comptes d’accueil et affectation des chambres.
- Délégations et événements : chefs de groupe, invités, effectifs et calendrier de la saison.
- Réservations : création groupée, disponibilités, affectations, présence, filtres et exports Excel/PDF multilingues.
- Dashboard métier : statistiques par résidence, disponibilités à 30 jours, activité récente et saison issue des événements Laravel.

Le périmètre fonctionnel prévu est entièrement implémenté. Aucune donnée métier fictive n’est injectée dans l’interface.
