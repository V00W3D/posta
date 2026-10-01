#!/bin/sh
# TYPE: Functional
# ROLE: Chequeos por búsqueda de texto del pipeline de CI (INFRA-08).
# RESPONSIBILITY: Replicar exactamente el paso grep-chequeos de .github/workflows/ci.yml.
# MAIN OPERATION: ci-greps.sh sale 0 si ningún patrón prohibido aparece, 1 si alguno aparece.
#
# Fuente única de los greps: tanto ci.yml como `bun run ci` invocan este
# script, así ambos ejecutan exactamente los mismos chequeos (CA-INFRA-08-02).
# Correr desde la raíz del repo: sh backend/scripts/ci-greps.sh
set -eu

# FUND-03: ningún límite de validación fuera de shared (salvo
# minLength(1 de no-vacío). Replica shared/tests/fund03.test.ts.
test -z "$(grep -rn --include='*.ts' -E 'v\.(maxLength|minLength|maxValue|minValue)\([0-9]' backend/src frontend/src 2>/dev/null | grep -v '/shared/' | grep -v '\.test\.' | grep -vE 'minLength\(1[,)]' || true)"
# FUND-03: sin .length contra números de límite (caja/detalle
# recortan muestra, env es secreto operativo: no validan).
test -z "$(grep -rn --include='*.ts' -E '\.length\s*(>=?|<=?|===?)\s*(2[0-9]|[3-9][0-9]|[0-9]{3,})\b' backend/src frontend/src 2>/dev/null | grep -v '/shared/' | grep -v '\.test\.' | grep -v 'features/world/caja.ts' | grep -v 'features/postas/detalle.ts' | grep -v 'config/env.ts' || true)"
test -z "$(grep -rln 'c\.req\.query' backend/src/modules || true)"
# FUND-04: nada lee params a mano fuera del handler. Excepción:
# postas/services/autoria.ts (guards de propiedad pre-validación que
# resuelven el dueño antes de que corran los vValidator del handler).
test -z "$(grep -rn --include='*.ts' 'c\.req\.param' backend/src/modules 2>/dev/null | grep -v 'postas/services/autoria.ts' | grep -v '\.test\.' || true)"
# FUND-11: ningún controlador cuenta intentos por su cuenta. Solo
# pueden anotar el almacén (utils/contadores.ts), el middleware
# (auth/services/limites.ts) y los servicios de auth que afinan por
# identificador (login/verify/recovery vía anotarAsync de limites).
test -z "$(grep -rn --include='*.ts' -E 'memAnotar|anotarAsync|[^_]anotar\(' backend/src 2>/dev/null | grep -v '\.test\.' | grep -v 'utils/contadores.ts' | grep -v 'modules/auth/services/limites.ts' | grep -v 'modules/auth/services/login.ts' | grep -v 'modules/auth/services/verify.ts' | grep -v 'modules/auth/services/recovery.ts' || true)"
# POST-12: el cliente no define verbos propios; la tabla única vive
# en shared (posta-shared). Solo vale re-exportar desde
# frontend/src/lib/domain/posta.ts. Tampoco hay «me gusta».
test -z "$(grep -rn --include='*.ts' -E 'VERBOS_POR_CATEGORIA\s*[:=]|TIPOS_ADHESION\s*=' frontend/src 2>/dev/null | grep -v '\.test\.' || true)"
test -z "$(grep -rni --include='*.ts' --include='*.svelte' -E 'me_gusta|me gusta' frontend/src backend/src shared/src 2>/dev/null | grep -v '\.test\.' || true)"
# PRIV-02: ninguna comparación de visibilidad fuera del predicado único
# (backend/src/modules/privacidad/visibilidad.ts). Vale chequear
# presencia (undefined) y validar el enum en el alta; lo prohibido es
# decidir por nivel ('privado'/'solo_yo'/'publica') o comparar la
# variable visibilidad fuera del predicado.
test -z "$(grep -rn --include='*.ts' -E "=== *'(privado|solo_yo|publica)'|'(privado|solo_yo|publica)' *===" backend/src 2>/dev/null | grep -v '\.test\.' | grep -v 'modules/privacidad/visibilidad.ts' || true)"
test -z "$(grep -rn --include='*.ts' -E 'visibilidad.{0,40}(===|!==)' backend/src 2>/dev/null | grep -v '\.test\.' | grep -v 'modules/privacidad/visibilidad.ts' | grep -v 'undefined' || true)"
# POST-20: ningún listado de postas fuera de buscarPostas. Solo
# buscar.ts lista (SELECT de filas + COUNT); el resto son accesos por
# id (detalle, mensajes, resolver, borrar, editar, reportes, moderación,
# autoria), conteos agregados del mapa (world/service.ts), exportación
# de datos propios (privacidad/datos.ts), sugerencias de autocompletado
# (world/sugerencias.ts: título top-4, sin paginado ni conteos),
# base compartida del feed
# (postas/services/store.ts: baseFeed la usa buscar.ts) e items de una posta.
test -z "$(grep -rn --include='*.ts' '\.from(postas)' backend/src 2>/dev/null | grep -v '\.test\.' | grep -v 'modules/postas/services/buscar.ts' | grep -v 'modules/world/service.ts' | grep -v 'modules/privacidad/datos.ts' | grep -v 'modules/postas/services/autoria.ts' | grep -v 'modules/postas/services/resolver.ts' | grep -v 'modules/postas/services/reportes.ts' | grep -v 'modules/postas/services/mensajes.ts' | grep -v 'modules/postas/services/editar.ts' | grep -v 'modules/postas/services/borrar.ts' | grep -v 'modules/admin/services/moderacion.ts' | grep -v 'modules/postas/services/store.ts' | grep -v 'modules/world/sugerencias.ts' | grep -v '\.from(postaItems)' || true)"
