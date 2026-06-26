# Extraction Data

Application full-stack pour extraire, stocker et consulter des offres publiques issues de BOAMP et TUNEPS, avec une interface React et une API Node.js/Express.

## Présentation

Ce projet permet de :
- récupérer des offres depuis des sources externes via des scripts Python ;
- stocker les données dans une base PostgreSQL ;
- exposer une API backend sécurisée avec authentification JWT ;
- afficher les résultats via un frontend React.

## Architecture

- Backend : Node.js + Express
- Frontend : React + React Router
- Base de données : PostgreSQL
- Conteneurisation : Docker + Docker Compose
- Scripts d’extraction : Python

## Prérequis

Avant de démarrer, assurez-vous d’avoir installé :
- Node.js 18+ ou supérieur
- Python 3
- Docker et Docker Compose

## Démarrage rapide avec Docker

1. Copier le fichier d’environnement :
   ```bash
   copy .env.example .env
   ```

2. Lancer l’application :
   ```bash
   docker compose up --build
   ```

3. Ouvrir les services :
   - Frontend : http://localhost:3001
   - Backend : http://localhost:3000
   - Base de données PostgreSQL : localhost:5432

## Démarrage manuel

### Backend

```bash
npm install
npm start
```

### Frontend

```bash
cd frontend
npm install
npm start
```

## Variables d’environnement

Le fichier .env doit contenir au minimum :

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=tunipages
DB_USER=postgres
DB_PASSWORD=postgres
JWT_SECRET=your_secret_key
PORT=3000
```

Les valeurs par défaut sont également définies dans docker-compose.yml.

## Structure du projet

```text
.
├── routes/              # Routes Express
├── scripts/             # Scripts Python d’extraction
├── frontend/            # Application React
├── data/                # Données locales utiles au projet
├── db.js                # Configuration de la base de données
├── server.js            # Point d’entrée du backend
├── docker-compose.yml   # Déploiement Docker
└── init.sql             # Initialisation de la base
```

## Principales routes API

- POST /login : authentification
- GET /profile : profil utilisateur
- POST /api/offres/scrape : lancement du scraping BOAMP
- POST /api/offres/scrape-tuneps : lancement du scraping TUNEPS
- GET /api/offres : récupération des offres
- POST /api/tuneps/extract : extraction des consultations TUNEPS

## Scripts Python

Les scripts sous le dossier scripts permettent d’extraire les données depuis les sources externes. Ils sont appelés par les routes backend.

## Développement

Pour continuer le projet, les étapes recommandées sont :
- ajouter des tests unitaires et d’intégration ;
- mettre en place une CI/CD ;
- améliorer la gestion des erreurs et des logs ;
- sécuriser davantage les secrets et les accès à la base ;
- documenter les endpoints API plus précisément.

## Licence

Projet interne / en cours de développement.
