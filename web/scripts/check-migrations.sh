#!/usr/bin/env bash
# Builds an empty scratch database from the migrations alone, the way a fresh clone would, then removes it.
set -euo pipefail
cd "$(dirname "$0")/.."   # the web folder
DB=echo_scratch
URL=$(node -e 'require("dotenv").config(); const u = new URL(process.env.DATABASE_URL); u.pathname = "/echo_scratch"; console.log(u.toString())')
admin() { docker compose -f ../docker-compose.yml exec -T postgres psql -U echo -d postgres -v ON_ERROR_STOP=1 "$@"; }
trap 'admin -c "DROP DATABASE IF EXISTS echo_scratch;" >/dev/null 2>&1 || true' EXIT
admin -c "DROP DATABASE IF EXISTS echo_scratch;" -c "CREATE DATABASE echo_scratch;"
DATABASE_URL="$URL" npx prisma migrate deploy
DATABASE_URL="$URL" npx prisma migrate status
echo "OK: an empty database builds from the migrations alone."
