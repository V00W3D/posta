#!/usr/bin/env sh
# TYPE: Functional
# ROLE: Restauración de un respaldo en una base limpia para prueba o recupero.
# RESPONSIBILITY: Restaurar un dump en la base indicada sin tocar otra base.
# MAIN OPERATION: pg_restore sobre una base existente y vacía.
#
# Uso: PG_DB=posta_limpia bun run db:restore backups/posta-FECHA.dump
# Propósito: INFRA-05 exige restauración probada. Falla si el dump no existe;
# efecto: la base destino queda con los datos del respaldo.
set -eu
DUMP="${1:?uso: db-restore <dump>}"
export PGHOST="${PG_HOST:-127.0.0.1}" PGPORT="${PG_PORT:-5432}" PGUSER="${PG_USER:?PG_USER es requerida}" PGDATABASE="${PG_DB:?PG_DB es requerida}"
if [ -n "${PG_PASS:-}" ]; then export PGPASSWORD="$PG_PASS"; fi
pg_restore --clean --if-exists -d "$PGDATABASE" "$DUMP"
echo "restaurado en: $PGDATABASE"
