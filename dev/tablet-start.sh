#!/bin/sh
# Démarrage de l'aperçu web de l'app tablette (docker-compose.dev.yml, service "tablet").
# Metro ne sait pas surveiller les fichiers en polling dans un dossier monté : nodemon le relance
# à chaque modification (~10 s), il suffit ensuite de recharger la page du navigateur.
# --dev-client : sert aussi l'APK "development" installé sur une vraie tablette (même Wi-Fi).
set -e
npm ci --no-audit --no-fund
EXPO_PUBLIC_DEV_TOKEN="$(node /dev-scripts/make-dev-token.mjs)"
export EXPO_PUBLIC_DEV_TOKEN
exec npx --yes nodemon@3.1.14 --legacy-watch --delay 1 --signal SIGTERM \
  --watch src --watch App.tsx --watch app.config.ts --watch assets \
  --ext ts,tsx,json,wav,png \
  --exec "npx expo start --dev-client --web --port 8081"
