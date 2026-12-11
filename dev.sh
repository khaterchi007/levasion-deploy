#!/usr/bin/env bash
# Raccourci pour l'environnement de développement local (voir docker-compose.dev.yml).
# Exemples : ./dev.sh up -d | ./dev.sh logs -f tablet | ./dev.sh restart api | ./dev.sh down
set -euo pipefail
cd "$(dirname "$0")"
export DEV_UID="$(id -u)" DEV_GID="$(id -g)"
# .env.dev (facultatif) : IP du PC + identifiants Google pour tester le vrai SSO sur une tablette
env_args=()
[ -f .env.dev ] && env_args=(--env-file .env.dev)
exec docker compose "${env_args[@]}" -f docker-compose.dev.yml "$@"
