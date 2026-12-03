#!/bin/sh
set -eu

cd /app

if [ ! -f package-lock.json ]; then
  echo "Falta frontend/package-lock.json"
  exit 1
fi

lock_hash="$(sha256sum package-lock.json | cut -d ' ' -f 1)"
if [ ! -f node_modules/.siged-lock-hash ] || [ "$(cat node_modules/.siged-lock-hash)" != "$lock_hash" ]; then
  npm ci --no-audit --no-fund
  printf '%s\n' "$lock_hash" > node_modules/.siged-lock-hash
fi

exec npm run dev -- --hostname 0.0.0.0 --port 3000
