#!/usr/bin/env bash
# Raccourci pour l'environnement de développement local (voir docker-compose.dev.yml).
# Exemples : ./dev.sh up -d | ./dev.sh logs -f tablet | ./dev.sh restart api | ./dev.sh down
set -euo pipefail
cd "$(dirname "$0")"
export DEV_UID="$(id -u)" DEV_GID="$(id -g)"
# .env.dev (facultatif) : IP du PC + identifiants Google pour tester le vrai SSO sur une tablette
env_args=()
[ -f .env.dev ] && env_args=(--env-file .env.dev)
# ID client Google Web : s'il n'est pas dans .env.dev, on reprend celui récupéré depuis EAS
# (cd ../levasion-tablet && npm run env:pull → .env.local)
if ! grep -qsE '^GOOGLE_WEB_CLIENT_ID=.+' .env.dev && [ -z "${GOOGLE_WEB_CLIENT_ID:-}" ]; then
  id="$(sed -nE 's/^EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=["'\'']?([^"'\'']*)["'\'']?$/\1/p' ../levasion-tablet/.env.local 2>/dev/null || true)"
  if [ -n "$id" ]; then export GOOGLE_WEB_CLIENT_ID="$id"; fi
fi
exec docker compose "${env_args[@]}" -f docker-compose.dev.yml "$@"
