#!/usr/bin/env bash
set -euo pipefail

if [[ "${RD_TEST_POSTGRES_READY:-0}" == 1 ]]; then
  exec "$@"
fi

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
admin_password="$(openssl rand -hex 24)"
runtime_password="$(openssl rand -hex 24)"
container="$(docker run --rm --detach --publish 127.0.0.1::5432 \
  -e POSTGRES_DB=resolution_desk -e POSTGRES_PASSWORD="$admin_password" \
  postgres:18-alpine@sha256:4239b4eefbca93fc6c8acc998198c6fdccfdf74d1c05f4aebf882998bdc01411)"
cleanup() {
  docker stop "$container" >/dev/null 2>&1 || true
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

port="$(docker port "$container" 5432/tcp)"
port="${port##*:}"
ready=0
for _ in $(seq 1 60); do
  if docker exec "$container" pg_isready -h 127.0.0.1 -U postgres -d resolution_desk >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 0.5
done
if [[ "$ready" != 1 ]]; then
  echo "Disposable PostgreSQL did not become ready" >&2
  exit 1
fi

DATABASE_MIGRATION_URL="postgresql://postgres:$admin_password@127.0.0.1:$port/resolution_desk" pnpm db:migrate
docker exec -i "$container" psql -v ON_ERROR_STOP=1 -q -U postgres -d resolution_desk \
  -v "runtime_password=$runtime_password" <<'SQL'
CREATE ROLE receipt_writer LOGIN PASSWORD :'runtime_password';
GRANT CONNECT ON DATABASE resolution_desk TO receipt_writer;
GRANT USAGE ON SCHEMA public TO receipt_writer;
GRANT SELECT, INSERT ON TABLE public.receipts TO receipt_writer;
SQL

export DATABASE_URL="postgresql://receipt_writer:$runtime_password@127.0.0.1:$port/resolution_desk"
export RD_TEST_POSTGRES_READY=1
"$@"
