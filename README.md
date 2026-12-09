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
