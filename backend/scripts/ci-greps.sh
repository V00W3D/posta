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

# FUND-03: ningún límite de validación fuera de contratos (salvo
# minLength(1 de no-vacío). Fuente: backend/src/contracts (duplicado UX en frontend/src/lib/contracts).
test -z "$(grep -rn --include='*.ts' -E 'v\.(maxLength|minLength|maxValue|minValue)\([0-9]' backend/src frontend/src 2>/dev/null | grep -v '/contracts/' | grep -v '\.test\.' | grep -vE 'minLength\(1[,)]' || true)"
# FUND-03: sin .length contra números de límite (caja/detalle
# recortan muestra, env es secreto operativo: no validan).
test -z "$(grep -rn --include='*.ts' -E '\.length\s*(>=?|<=?|===?)\s*(2[0-9]|[3-9][0-9]|[0-9]{3,})\b' backend/src frontend/src 2>/dev/null | grep -v '/contracts/' | grep -v '\.test\.' | grep -v 'features/mundo/caja.ts' | grep -v 'features/postas/detail.ts' | grep -v 'src/env.ts' || true)"
test -z "$(grep -rln 'c\.req\.query' backend/src/api backend/src/db.ts backend/src/env.ts backend/src/app.ts 2>/dev/null | grep -v 'api/mount.ts' || true)"
# (Excepción: api/mount.ts lee la query cruda solo para paginación, que valida
# a mano con 400+campo vía parseOffset/parseCursor.)
# FUND-04: nada lee params a mano fuera del handler. Excepción:
# api/modules/posts/base.ts (bloque guards: propiedad pre-validación que
# resuelven el dueño antes de que corran los vValidator del handler).
# api/alias-redirect.ts (copia params crudos a la ruta canónica sin
# consumirlos: el canónico valida después del 308).
test -z "$(grep -rn --include='*.ts' 'c\.req\.param' backend/src 2>/dev/null | grep -v 'api/modules/posts/base.ts' | grep -v 'api/alias-redirect.ts' | grep -v '\.test\.' || true)"
# FUND-11: ningún controlador cuenta intentos por su cuenta. Solo
# pueden anotar el almacén (api/stores/counters.ts), el middleware
# (api/middleware/limits.ts) y la lógica de auth que afina por
# identificador (session/account vía recordAsync de limits; account.ts se
# partió en account/verify/recovery/two-factor: misma lógica, mismos archivos).
test -z "$(grep -rn --include='*.ts' -E 'memCount|memClear|recordAsync|[^_]record\(' backend/src 2>/dev/null | grep -v '\.test\.' | grep -v 'v\.record(' | grep -v 'api/stores/counters.ts' | grep -v 'api/middleware/limits.ts' | grep -v 'api/modules/auth/session.ts' | grep -v 'api/modules/auth/account.ts' | grep -v 'api/modules/auth/verify.ts' | grep -v 'api/modules/auth/recovery.ts' | grep -v 'api/modules/auth/two-factor.ts' || true)"
# E7: el único parseo fecha→ms vive en time.ts (msOf); nadie usa new Date().getTime().
test -z "$(grep -rn --include='*.ts' -E 'new Date\([^)]*\)\.getTime|\+new Date' backend/src 2>/dev/null | grep -v '\.test\.' | grep -v 'src/time.ts' || true)"
# POST-12: el cliente no define verbos propios; la tabla única vive
# en backend/src/contracts. El frontend solo duplica la tabla en
# frontend/src/lib/contracts/verbs.ts (paridad con test). Tampoco hay «me gusta».
test -z "$(grep -rn --include='*.ts' -E 'VERBS_BY_CATEGORY\s*[:=]|RESPONSE_TYPES\s*=' frontend/src 2>/dev/null | grep -v '\.test\.' | grep -v 'lib/contracts/verbs.ts' || true)"
# La carpeta del TFI es prosa: «aprendí a odiarla» habla del gusto por la POO,
# no del feed. Se excluye el contenido del documento, no el código.
test -z "$(grep -rni --include='*.ts' --include='*.svelte' -E 'me_gusta|me gusta' frontend/src backend/src 2>/dev/null | grep -v '\.test\.' | grep -v 'features/carpeta/contenido/' || true)"
# PRIV-02: ninguna comparación de visibilidad fuera del predicado único
# (backend/src/api/visibility.ts). Vale chequear
# presencia (undefined) y validar el enum en el alta; lo prohibido es
# decidir por nivel ('privado'/'solo_yo'/'publica') o comparar la
# variable visibilidad fuera del predicado.
test -z "$(grep -rn --include='*.ts' -E "=== *'(privado|solo_yo|publica)'|'(privado|solo_yo|publica)' *===" backend/src 2>/dev/null | grep -v '\.test\.' | grep -v 'api/visibility.ts' || true)"
test -z "$(grep -rn --include='*.ts' -E 'visibilidad.{0,40}(===|!==)' backend/src 2>/dev/null | grep -v '\.test\.' | grep -v 'api/visibility.ts' | grep -v 'undefined' || true)"
# POST-20: ningún listado de posts fuera de searchPosts. Solo
# reading.ts de posts lista (searchPosts: SELECT de filas + COUNT); el resto
# son accesos por id (detalle, mensajes, resolver, borrar, editar, reportes,
# moderación, autoria), memoria opt-in (world/profile.ts: veredictos propios),
# exportación de datos propios (api/modules/auth/privacy.ts) y conteos de
# vínculo (social/ties.ts: subconsulta de ids, sin paginado ni conteos).
# Excepción: scripts/seed.ts (siembra demo en dev, no lista posts a usuarios).
test -z "$(grep -rn --include='*.ts' '\.from(posts)' backend/src 2>/dev/null | grep -v '\.test\.' | grep -v 'api/modules/posts/' | grep -v 'api/modules/social/ties.ts' | grep -v 'api/modules/world/profile.ts' | grep -v 'api/modules/auth/privacy.ts' | grep -v 'api/modules/auth/export-data.ts' | grep -v 'api/modules/admin/users.ts' | grep -v 'api/modules/admin/moderation.ts' | grep -v 'api/report-target.ts' | grep -v 'src/scripts/seed.ts' | grep -v '\.from(postItems)' || true)"
# (Excepción: api/report-target.ts resuelve el dueño por id — no es un listado.)
# (Excepción: profile.ts lee veredictos de postas propias del dueño
# autenticado — no es un listado público, es la memoria opt-in IA-06.)
# INFRA-12: sin console.* fuera del logger. El logger (api/telemetry.ts)
# escribe con process.stdout/stderr; los scripts/*.ts (checkers CLI) sí
# pueden loguear a consola. Se excluyen comentarios y ejemplos JSDoc.
test -z "$(grep -rn --include='*.ts' --include='*.svelte' -E 'console\.(log|error|warn|info|debug|trace)' backend/src frontend/src 2>/dev/null | grep -v '\.test\.' | grep -vE ':[0-9]+:\s*(\*|//)' || true)"
# DIS-05/RV-01: cero emojis y pictogramas Unicode en el frontend.
# Se excluyen comentarios y JSDoc (documentan el porqué, no renderizan).
# Excepción POST-15 (E., dueña la lista cerrada): contracts/reacciones.ts es
# vocabulario de datos (como VERB_LABELS), no cromo de UI; los pictogramas de
# interfaz siguen prohibidos en todo lo demás. all-emojis.ts es el
# catálogo generado del selector (datos, no cromo).
test -z "$(grep -rn --include='*.ts' --include='*.svelte' -P '[✓✕⋯▾↑←→‹›＋\x{1F1E6}-\x{1F1FF}\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}\x{2B00}-\x{2BFF}]' frontend/src 2>/dev/null | grep -v 'lib/contracts/reacciones.ts' | grep -v 'lib/contracts/all-emojis.ts' | grep -vE ':[0-9]+:\s*(\*|//|/\*\*|<!--)' || true)"
# DIS-04: sin z-index numérico fuera de los tokens --z-* (salvo SVG generados).
test -z "$(grep -rn --include='*.svelte' --include='*.css' -E 'z-index:\s*[0-9]|z-\[[0-9]|z-[0-9]+[^a-z-]' frontend/src 2>/dev/null | grep -v 'diagramas/' | grep -vE ':[0-9]+:\s*(\*|//|/\*\*|<!--)' || true)"
# DIS-33: fechas/números/moneda solo desde lib/utils.ts.
test -z "$(grep -rn --include='*.ts' --include='*.svelte' -E 'toLocale(Date|Time|String)|new Intl\.|Intl\.(Number|DateTime|RelativeTime)Format' frontend/src 2>/dev/null | grep -v 'lib/utils.ts' | grep -v '\.test\.' | grep -v 'Intl.Segmenter' | grep -vE ':[0-9]+:\s*(\*|//|/\*\*|<!--)' || true)"
# DIS-19: los textos de error salen de lib/voz/messages.ts, no a mano.
test -z "$(grep -rn --include='*.svelte' --include='*.ts' -E \"'(Usuario o contraseña incorrectos|Demasiados intentos|No pudimos|Se cortó la conexión|Ese código|Código inválido|Escribí tu clave|Escribí BAJA|Falta verificar|cuenta está suspendida|Completá tu identidad|No podés enviar mensajes a esta persona|no vale para esta posta)'\" frontend/src 2>/dev/null | grep -v 'lib/voz/messages.ts' || true)"
# DIS-06: un solo <header> de página, el del Shell. La cabecera de una tarjeta
# vive dentro de su <article> y ahí <header> es HTML válido: se permite esa.
test -z "$(grep -rn --include='*.svelte' '<header' frontend/src 2>/dev/null | grep -v 'features/navegacion/Shell.svelte' | grep -v 'features/postas/PostNoteHeader.svelte' || true)"
# DIS-13: Skeleton solo en su definición, ViewState y la página de referencia.
test -z "$(grep -rn --include='*.svelte' '<Skeleton' frontend/src 2>/dev/null | grep -v 'primitives/Skeleton.svelte' | grep -v 'primitives/ViewState.svelte' | grep -v 'routes/_diseno/' || true)"
# RV-17: cero bordes redondeados salvo círculos funcionales (avatar, spinner, Shell).
test -z "$(grep -rn --include='*.svelte' --include='*.css' 'rounded-' frontend/src 2>/dev/null | grep -v 'rounded-full' | grep -v '\-none' || true)"
test -z "$(grep -rn --include='*.svelte' --include='*.css' 'border-radius' frontend/src 2>/dev/null | grep -v 'frontend/src/app.css' | grep -v 'primitives/Skeleton.svelte' | grep -v 'features/postas/PostNote.svelte' | grep -v 'features/postas/PostNoteHeader.svelte' | grep -v 'features/postas/PostPaper.svelte' | grep -v 'features/carpeta/documento.css' || true)"
test -z "$(grep -rln --include='*.svelte' 'rounded-full' frontend/src 2>/dev/null | grep -v 'primitives/Avatar.svelte' | grep -v 'primitives/Button.svelte' | grep -v 'features/navegacion/Shell.svelte' || true)"
# RV-17 (chinche de marca + avatar en papelitos): en PostNote/PostNoteHeader/PostPaper solo radius-full.
test -z "$(grep -rn --include='*.svelte' 'border-radius' frontend/src/lib/features/postas/PostNote.svelte frontend/src/lib/features/postas/PostNoteHeader.svelte frontend/src/lib/features/postas/PostPaper.svelte 2>/dev/null | grep -v 'var(--radius-' || true)"
# DIS-15 CA-04: el hover del papelito solo cambia box-shadow y translate.
test -z "$(grep -rn --include='*.svelte' -A3 ':hover' frontend/src/lib/features/postas/PostNote.svelte frontend/src/lib/features/postas/PostPaper.svelte 2>/dev/null | grep -E 'rotate:|filter:|outline:|drop-shadow' | grep -v ': none' || true)"
# H4-D4: schema por dominio sin barril (D4): ningún export * en schema/.
test -z "$(grep -rn --include='*.ts' 'export \*' backend/src/schema/ 2>/dev/null || true)"
# H4-D2: los alias compat usan aliasRedirect (308), no defineEndpoint,
# salvo los 4 shape-changers documentados (D2: cambian forma, no redirigen).
test -z "$(grep -rn --include='*.ts' 'defineEndpoint(.*Alias' backend/src 2>/dev/null | grep -v 'api/modules/auth/privacy.ts' | grep -v 'api/modules/social/mark-notification-read.ts' | grep -v 'api/modules/social/send-direct.ts' | grep -v 'api/modules/admin/restore-user.ts' || true)"
