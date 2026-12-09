#!/usr/bin/env bash
# Start the persistent local Docker Postgres, migrate, and grant runtime rights.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker is required for the local PostgreSQL instance" >&2
  exit 1
fi

docker compose up -d postgres

ready=0
for _ in $(seq 1 60); do
  if docker compose exec -T postgres pg_isready -h 127.0.0.1 -U postgres -d resolution_desk >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 0.5
done
if [[ "$ready" != 1 ]]; then
  echo "Local PostgreSQL did not become ready" >&2
  exit 1
fi

export DATABASE_MIGRATION_URL="${DATABASE_MIGRATION_URL:-postgresql://postgres:resolution_desk_local_admin@127.0.0.1:5432/resolution_desk}"
export DATABASE_URL="${DATABASE_URL:-postgresql://receipt_writer:resolution_desk_local_runtime@127.0.0.1:5432/resolution_desk}"

pnpm db:migrate

docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U postgres -d resolution_desk <<'SQL'
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'receipt_writer') THEN
    CREATE ROLE receipt_writer LOGIN PASSWORD 'resolution_desk_local_runtime';
  END IF;
END
$$;
GRANT CONNECT ON DATABASE resolution_desk TO receipt_writer;
GRANT USAGE ON SCHEMA public TO receipt_writer;
GRANT SELECT, INSERT ON TABLE public.receipts TO receipt_writer;
SQL

echo "PASS local Postgres is up"
echo "DATABASE_URL=$DATABASE_URL"
echo "DATABASE_MIGRATION_URL=$DATABASE_MIGRATION_URL"
