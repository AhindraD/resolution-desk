#!/bin/bash
set -euo pipefail
# Runs only on first volume init inside the Postgres container.
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<'SQL'
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'receipt_writer') THEN
    CREATE ROLE receipt_writer LOGIN PASSWORD 'resolution_desk_local_runtime';
  END IF;
END
$$;
GRANT CONNECT ON DATABASE resolution_desk TO receipt_writer;
GRANT USAGE ON SCHEMA public TO receipt_writer;
SQL
