#!/bin/sh
# Adds missing demo offers online and gives ended ones a new pickup time.
set -e
cd "$(dirname "$0")/.."
trap 'rm -f .env.online' EXIT
umask 077
vercel env pull .env.online --environment production --yes >/dev/null 2>&1
DATABASE_URL=$(grep '^DATABASE_URL=' .env.online | cut -d= -f2- | tr -d '"')
export DATABASE_URL
.venv/bin/python -c "from app.core.database import engine; print('Database:', engine.url.host)"
.venv/bin/python -m app.seed
