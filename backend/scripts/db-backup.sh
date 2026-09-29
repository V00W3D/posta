#!/usr/bin/env sh
# TYPE: Functional
# ROLE: Respaldo de la base PostgreSQL antes de migrar/desplegar.
# RESPONSIBILITY: Generar un dump con fecha en backups/ y fallar si pg_dump falla.
# MAIN OPERATION: pg_dump con vars PG_* genera backups/posta-AAAAMMDD-HHMMSS.dump.
#
# Uso: PG_USER=posta PG_DB=posta bun run db:backup
# Propósito: INFRA-05 exige respaldo previo a migrar solo hacia adelante.
# Falla si pg_dump no está o la conexión falla; efecto: backups/*.dump fechado.
set -eu
SALIDA="${1:-backups/posta-$(date +%Y%m%d-%H%M%S).dump}"
mkdir -p "$(dirname "$SALIDA")"
export PGHOST="${PG_HOST:-127.0.0.1}" PGPORT="${PG_PORT:-5432}" PGUSER="${PG_USER:?PG_USER es requerida}" PGDATABASE="${PG_DB:?PG_DB es requerida}"
if [ -n "${PG_PASS:-}" ]; then export PGPASSWORD="$PG_PASS"; fi
pg_dump -Fc -f "$SALIDA"
echo "respaldo: $SALIDA"
