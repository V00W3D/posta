#!/bin/sh
# TYPE: Functional
# ROLE: Orquestador CI en paralelo (rápido sin recortar cobertura estática).
# RESPONSIBILITY: Correr grupos independientes a la vez. Suite mínima de
# invariantes (grupo tests, desacoplada de la DB); la verificación
# funcional es visual con browser-agent.
# MAIN OPERATION: Todos los grupos en paralelo (un log por grupo).
set -eu
mkdir -p /tmp/posta-ci
lanzar() {
	nombre="$1"; shift
	( "$@" >"/tmp/posta-ci/$nombre.log" 2>&1 ) &
	echo "$!:$nombre" >> /tmp/posta-ci/jobs
}
echo "[ci] grupos (paralelo)"
rm -f /tmp/posta-ci/jobs; touch /tmp/posta-ci/jobs
# INFRA-15: el build genera archivos públicos; en CI/gate con valores de ejemplo.
export PUBLIC_ORIGIN="${PUBLIC_ORIGIN:-https://posta.ejemplo.com}"
export SECURITY_CONTACT="${SECURITY_CONTACT:-mailto:seguridad@ejemplo.com}"
export PUBLIC_TUTOR="${PUBLIC_TUTOR:-Nombre Apellido}"
lanzar types bun run typecheck
lanzar lint bun --filter 'frontend' lint
lanzar build bun --filter 'frontend' build
lanzar db sh -c "bun --filter 'posta-backend' db:migrate && bun --filter 'posta-backend' db:drift"
lanzar greps sh backend/scripts/ci-greps.sh
lanzar checks sh -c 'bun scripts/check.ts estilo && bun scripts/check.ts lenguaje && bun scripts/check.ts diseno && bun scripts/check.ts tipografia && bun scripts/check.ts layout && bun scripts/check.ts esquema && bun scripts/gen.ts contracts --check && bun scripts/gen.ts client --check && bun scripts/gen.ts ejemplos'
lanzar quality sh -c 'bun run quality:duplication && bun run quality:unused && bun run quality:imports'
lanzar docs bun run docs:code
lanzar tests bun --filter 'posta-backend' test
falla=0
while IFS= read -r trabajo || [ -n "$trabajo" ]; do
	pid="${trabajo%%:*}"; nombre="${trabajo##*:}"
	wait "$pid" || { echo "[ci] ROJO: $nombre (ver /tmp/posta-ci/$nombre.log)"; falla=1; }
done < /tmp/posta-ci/jobs
[ "$falla" -ne 0 ] && { echo "[ci] grupo ROJO"; exit 1; }
echo "[ci] VERDE (estático + invariantes; lo funcional se verifica con browser-agent)"
