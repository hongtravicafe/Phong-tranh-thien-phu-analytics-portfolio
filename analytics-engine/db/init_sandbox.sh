#!/bin/sh
set -eu

echo "[init_sandbox] Running SQL schema 01 -> 05..."
for f in \
  /sql/01_oltp_schema.sql \
  /sql/02_seed_catalog_v1.sql \
  /sql/03_analytics_star_schema.sql \
  /sql/04_semantic_layer.sql \
  /sql/05_security_rls_and_roles.sql
do
  echo "[init_sandbox] Applying $f"
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -f "$f"
done

echo "[init_sandbox] Enabling LOGIN for ai_analyst_readonly (sandbox only)..."
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -c \
  "ALTER ROLE ai_analyst_readonly WITH LOGIN PASSWORD 'sandbox_readonly_2027';"

if [ -f /data/load_generated.sql ]; then
  echo "[init_sandbox] Loading generated CSV dataset via /data/load_generated.sql..."
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -f /data/load_generated.sql
else
  echo "[init_sandbox] /data/load_generated.sql not found yet. Run generator/generate_sandbox_data.py then execute load_generated.sql."
fi

echo "[init_sandbox] Done."
