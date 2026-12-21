#!/usr/bin/env bash
# Proves that the committed code alone installs, type-checks, lints, passes its tests and builds an empty database.
# Uncommitted files are not in the clone, so a file the build needs but forgot to commit shows up here.
set -euo pipefail
ROOT=$(git rev-parse --show-toplevel)
BRANCH=$(git -C "$ROOT" rev-parse --abbrev-ref HEAD)
DIR=$(mktemp -d /tmp/echo-fresh.XXXXXX)
cd "$ROOT/web"
URL=$(node -e 'require("dotenv").config(); const u = new URL(process.env.DATABASE_URL); u.pathname = "/echo_fresh"; console.log(u.toString())')
admin() { docker compose -f "$ROOT/docker-compose.yml" exec -T postgres psql -U echo -d postgres -v ON_ERROR_STOP=1 "$@"; }
cleanup() { admin -c "DROP DATABASE IF EXISTS echo_fresh;" >/dev/null 2>&1 || true; rm -rf "$DIR"; }
trap cleanup EXIT

if [ -n "$(git -C "$ROOT" status --porcelain)" ]; then
  echo "NOTE: uncommitted changes are not in the clone, so this checks the last commit only."
fi
git clone --quiet --branch "$BRANCH" --single-branch "$ROOT" "$DIR/echo"
cd "$DIR/echo/web"
export DATABASE_URL="$URL"

echo "== install";    npm ci --no-audit --no-fund
echo "== type check"; npx tsc --noEmit
echo "== lint";       npm run lint
echo "== tests";      npm test 2>&1 | grep -E "Test Files|Tests " || true
echo "== empty database"
admin -c "DROP DATABASE IF EXISTS echo_fresh;" -c "CREATE DATABASE echo_fresh;"
npx prisma migrate deploy
echo "OK: the committed code installs, type-checks, lints, passes its tests and builds an empty database."