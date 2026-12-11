# levasion-deploy

Déploiement de la solution de commande à table du bar **L'Évasion** (`levasion-bar.com`).

```
 Client (téléphone)                         Serveur (tablette Android/iOS)
   scanne le QR de la table                   app "L'Évasion Staff"
   https://levasion-bar.com/t/12?k=…          connexion Google (SSO)
            │                                            ▲  Socket.IO (temps réel)
            ▼                                            │
 ┌──────────────────────── VPS (Docker) ──────────────────────────────┐
 │  Caddy :443 (HTTPS Let's Encrypt auto)                             │
 │    ├── /            → web  (ghcr.io/<owner>/levasion-web, nginx)   │
 │    ├── /api/*       → api  (ghcr.io/<owner>/levasion-api, Node)    │
 │    └── /socket.io/* → api                                          │
 │  volume api_data : base SQLite (menu + commandes)                  │
 └────────────────────────────────────────────────────────────────────┘
```

## Les 4 dépôts

| Dépôt | Contenu | CI GitHub Actions |
|---|---|---|
| `levasion-api` | API Node.js : menu, commandes, SSO Google, temps réel | tests + image Docker → GHCR |
| `levasion-web` | Site client React (menu cliquable, panier, suivi) | image Docker → GHCR |
| `levasion-tablet` | App Expo/React Native pour les serveurs | typecheck + build APK/IPA via EAS |
| `levasion-deploy` | Ce dépôt : docker compose, Caddy, QR codes, procédure | déploiement SSH manuel |

👉 **Procédure complète pas à pas : [DEPLOIEMENT.md](DEPLOIEMENT.md)**

## Contenu

- `docker-compose.yml` + `Caddyfile` : la stack de production
- `.env.example` : variables à copier dans `.env` sur le serveur (jamais commité)
- `scripts/generate-qr.mjs` : génère les QR codes signés des tables + une planche A4 imprimable
- `.github/workflows/deploy.yml` : bouton « déployer » (pull des images + redémarrage via SSH)

## Développement local (Docker)

Prérequis : Docker, et les dépôts clonés côte à côte (`levasion-api`, `levasion-web`, `levasion-tablet`, `levasion-deploy`).

```bash
cd levasion-deploy
./dev.sh up -d          # 1er lancement : quelques minutes (installation des dépendances)
./dev.sh logs -f        # suivre les logs (ou : ./dev.sh logs -f api)
./dev.sh down           # arrêter   |   ./dev.sh down -v : repartir de zéro (base + node_modules)
```

| URL | Service |
|---|---|
| http://localhost:5173/t/5 | Site client, table 5 (pas de clé `?k=` en dev) |
| http://localhost:8081 | App tablette en aperçu web → bouton **Connexion de développement** |
| http://localhost:3000/api/health | API |

- Le code est monté depuis vos dépôts : **API** redémarre seule (nodemon), **site** se recharge seul (Vite),
  **tablette** : Metro est relancé automatiquement (~10 s), puis rechargez la page.
- Le site appelle l'API **directement** sur `http://localhost:3000` (`VITE_API_URL`, CORS autorisé côté API).
  Mettre `VITE_API_URL: ""` dans `docker-compose.dev.yml` pour repasser par le proxy de Vite.
- La connexion Google n'existe pas en aperçu web : un jeton de session de dev (`dev@example.com`) est généré
  au démarrage par `dev/make-dev-token.mjs`. Il n'est jamais inclus dans l'APK.
