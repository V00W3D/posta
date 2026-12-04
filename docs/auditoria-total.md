# Auditoría total — inventario exhaustivo de mejoras

> Nivel aplicado: auditoría amplia, protocolo completo (§3). Rama: `consolidacion-contrato`.
> Estado previo (observado): rondas 1–2 aplicadas y commiteadas (cliente tipado,
> alias 308, sin barriles, schema por dominio, reloj, vocabulario, logs ALS, emojis
> lazy, idempotencia default-on, visibilidad única, precio único, suite invariantes,
> DX reset-password/CORS, baseline exacto, COUNT medido, residuos fuera). CI VERDE.
> Este documento lista **todo lo que queda**, sin ejecutar nada.
> Rótulos: **(observado)** / **(medido)** / **(inferido)**.

## Cobertura del barrido

- Recorrido (observado): `backend/src/api/**`, `backend/src/contracts/**`,
  `backend/src/schema/**`, `backend/src/time.ts`, `backend/src/env.ts`,
  `backend/tests/`, `frontend/src/lib/**`, `frontend/src/routes/**`,
  `scripts/`, `knip.json`, `.jscpd.json`, reportes jscpd generados en el acto.
- No recorrido: `docs/tfi/*.pdf` (institucional, fuera del sistema),
  `dump.md` (artefacto regenerable), migraciones SQL históricas (solo lectura
  parcial vía `db:drift` en CI).
- Herramientas usadas (medido): jscpd (63 clones, 1095 líneas duplicadas, 1.76%),
  grep estructural, diff por pares, `bun test`, `bunx tsc`, `svelte-check`.

## Tabla de hallazgos

Formato contractual: `id | concepto | ocurrencias | variaciones | verdad canónica |
destino | antes→después | riesgo | prioridad`.

### A. Importación dinámica por inercia (el hallazgo mayor por conteo)

| id | concepto | ocurrencias (observado) | variaciones | verdad canónica | destino | antes→después | riesgo | prioridad |
|---|---|---|---|---|---|---|---|---|
| A1 | `await import()` para `orm`/`schema`/`drizzle-orm` dentro de funciones | ~100 sitios (medido con grep): `visibility.ts`×18, `post-write.ts`×11, `message-rows.ts`×8, `guards.ts`×5, `feed-search.ts`×5, `counters.ts`×5, `public-profile.ts`×5, `notifications-svc.ts`×4 | Idénticas (3 líneas por función) | Import estático en cabecera; dinámico solo ante ciclo real | Mismo archivo | ~100→~10 | Bajo (tsc lo demuestra) | P1 |
| A2 | Ciclos reales que sobrevivirían a A1 | `posts/guards.ts:25`→`social/index.ts`; `social/laya.ts:13`→`posts/chat-judge.ts`; `notifications-svc.ts`→`posts/inicio-rows.ts` + `api/visibility.ts` (observado) | — | Mover `post-ops`/`touchChat`/tipos a módulo neutro o invertir la arista; prohibir `await import` fuera de lista blanca vía ci-greps | Módulo nuevo o reubicación | ciclos 3→0 | Medio | P1 (bloquea A1) |
| A3 | `touchMessagePost`/`touchChat` envueltos en try/catch idéntico en cada llamada | `message-react.ts:34-36` y `:45-47` (observado, mismo comentario "el juicio no rompe la reacción"); buscar `touchChat(` y `touchPost(` para el resto | Solo cambia la función tocada | Helper `withTouch(fn)` o mover el try/catch dentro de `touch*` (el juicio nunca debe romper: la política ya existe, falta el mecanismo) | `post-judge.ts`/`chat-judge.ts` | N wrappers→0 | Bajo | P2 |

### B. Visibilidad y autorización (seguridad, prioridad máxima)

| id | concepto | ocurrencias | variaciones | verdad canónica | destino | antes→después | riesgo | prioridad |
|---|---|---|---|---|---|---|---|---|
| B1 | Regla de visibilidad en 3 lugares: niveles (`contracts/post.ts`), SQL literal (`visibleTo`, `visibility.ts:36-55`), TS (`canSee`, `visibility.ts:63+`) | (observado, archivo y líneas exactas arriba) | Hoy coinciden; nada impide que diverjan; agregar un nivel = 3 ediciones | Tabla única nivel→predicado que genera ambos, o test de paridad sobre matriz 9 niveles × {anónimo, ajeno, seguidor, amigo, mejor, pareja, miembro, admin} | `visibility.ts` + `backend/tests/visibility.test.ts` | 3→1 + prueba | Medio-alto | P1 |
| B2 | Chequeos de capacidad dispersos con vocabularios distintos | `canActAs` (grupos), `hasRole` (`message-react.ts:13`, ¡vive en reacciones de mensajes pero lo usan endpoints de posts!), `requireAuthorOrGroupRole` (`guards.ts`), chequeos inline de rol en `group-membership.ts` | Misma pregunta ("¿puede X hacer Y?") con 4 respuestas | Servicio único `capability(userId, acción, recurso)`; `hasRole` se muda a authz neutro | Módulo authz nuevo | 4→1 | Alto (seguridad) | P1 |
| B3 | Transiciones de reporte en 2 módulos | `admin/moderation.ts:106-130` ↔ `posts/reports.ts:116-140` (medido jscpd: 7+15 líneas) | Admin actúa sobre cualquiera; usuario sobre lo propio | Máquina `report-transition.ts`: estados válidos + quién puede; ambos endpoints la llaman | Nuevo servicio | 2→1 | Medio (seguridad) | P1 |
| B4 | `personalizada` = seguidores − ocultos (MEDIDO 2026-10-08: 10k postas + 1k ocultos, con ROLLBACK: el NOT EXISTS sale 2.7ms vs 1.7ms sin él porque el planificador usa Hash Anti Join, no N+1 por fila. Sin caso a 10× el volumen real (38 postas). Puerta: reabrir si el p95 del feed supera 500ms o el hash por visor deja de caber en memoria) | `visibility.ts:49` (observado) | — | (inferido) A volumen, el `NOT EXISTS` por fila del feed es el primer candidato a medir (§5) antes de tocarlo; registrar el umbral | Medición, no cambio | — | Bajo | P2 (medir) |

### C. Endpoints espejo (factorías, precedente existente)

| id | concepto | ocurrencias | variaciones | verdad canónica | destino | antes→después | riesgo | prioridad |
|---|---|---|---|---|---|---|---|---|
| C1 | aceptar/rechazar miembro de grupo | `accept-member.ts` ↔ `reject-member.ts` (observado con diff: solo servicio + strings) | Mismo shape, distinto verbo | `make-membership-decision.ts` (precedente observado: `make-legal-doc`, `make-unreact`) | Nuevo factory | 2→1 | Bajo | P2 |
| C2 | Trío de reacciones | `list-reactions.ts` ↔ `list-message-reactions.ts` (medido: 19 líneas) + `get-verdict.ts` ↔ ambos (12 líneas) | Fuente (`post-react` vs `message-react`) y política de `reactors` | Agregador común parametrizado por fuente + política `reactors` | Servicio común | 3→1 parcial | Medio (privacidad de `reactors`) | P2 |
| C3 | `change-role.ts` vs `transfer-group.ts` + resto de endpoints de grupo | Params `slug`/`username` como `v.pipe(v.string(), v.minLength(1))` redeclarado por endpoint (observado en diff) | Idénticos | `SlugParam`, `UsernameParam`, `RolePicklist` en `contracts/`; los contratos los referencian | `contracts/` | N→3 | Bajo | P2 |
| C4 | `delete-message.ts` ↔ `update-message.ts` (8 líneas), `delete-group.ts` ↔ `leave-group.ts` ↔ `request-join.ts` (6 líneas), `list-seen.ts` ↔ `record-seen.ts` | (medido jscpd) | Resolver + chequear + mutar, mismo esqueleto | EVALUADO 2026-10-08: irreducible. Par 1 comparte 2 líneas (guard + params) con distinto servicio/método/cuerpo. Par 2: delete exige owner, los otros solo `groupContext`. Par 3: el chequeo de autor diverge (list niega 403 a ajenos, record retorna visto:false al propio); un helper común pediría ramas = ceremonia | Ninguno (mínimo necesario) | 3 pares→3 pares | Bajo | P3 (cerrado) |

### D. Tiempo y constantes (extensión natural de la ronda 2)

| id | concepto | ocurrencias | variaciones | verdad canónica | destino | antes→después | riesgo | prioridad |
|---|---|---|---|---|---|---|---|---|
| D1 | `new Date(x).getTime()` parseando fechas de la DB a mano | 6+ sitios (observado): `tokens.ts:206,253,280,281`, `session-svc.ts:88,89,100`, `verify.ts:198` | Mismo parseo, distintos campos | `msOf(row, campo)` / `isoOf` en `time.ts` (el módulo ya existe por ronda 2) | `time.ts` | 6+→1 | Bajo | P2 |
| D2 | Filtro "vivos" + orden por fecha duplicado | `tokens.ts:280-281` ↔ `session-svc.ts:88-89` (observado, misma forma, distinto campo fecha) | Solo el campo (`createdAt` vs `lastSeenAt`) | Genérico `aliveRows(rows, dateOf)` | `time.ts` o helper | 2→1 | Bajo | P2 |
| D3 | Constantes de sintonía dispersas sin dueño ni unidades declaradas | `MAX_BUFFER=50`, `MAX_CONEXIONES=3` (hub), `MAX_CODE_ATTEMPTS=5`, `ROTATION_SECS`, `GRACE_SECS=30`, `SEEN_MS=60_000`, `MAX_MEDIA_BYTES`, `WINDOW_SECS`, `ESPERAS=[1s,2s,5s,10s,30s]` (frontend events), heartbeat 25s/30s | Cada una vive junto a su uso; ninguna declara unidades en el nombre salvo `*_MS`/`*_SECS` | Registro único de sintonía (o convención: toda constante temporal en ms con sufijo `_MS`, documentada en un solo lugar) | Convención + revisión | N→1 criterio | Bajo | P3 |
| D4 | `process.env.MEDIOS_DIR` leído directo, bypaseando `env.ts` | `media/common.ts:22` (observado) | Único bypass conocido | Pasar por `env()` parseado y validado | `env.ts` | 1→0 bypasses | Bajo (seguridad: config sin validar) | P2 |

### E. Limpieza y trabajos (jobs)

| id | concepto | ocurrencias | variaciones | verdad canónica | destino | antes→después | riesgo | prioridad |
|---|---|---|---|---|---|---|---|---|
| E1 | `cleanTokens` con DOS implementaciones según `external?` esté o no | `jobs/tasks.ts:28-40` (observado): SQL crudo si hay DB externa, delega a `tokens.clear` si no | Misma purga, dos verdades (si divergen, cada instancia limpia distinto) | Una sola implementación que reciba `Db` (el `db(external)` helper ya existe ahí mismo) | `jobs/tasks.ts` | 2→1 | Medio (divergencia silenciosa entre instancias) | P1 |
| E2 | `purgeAccounts` borra fila por fila en loop | `jobs/tasks.ts:44-67` (observado: `for… delete…where id`) | — | `DELETE … WHERE` en una sentencia (la cascada ya la hace la FK) | Mismo archivo | N+1→1 query | Bajo (medir antes/después) | P2 |
| E3 | Planificador en proceso con `setInterval` + advisory lock + mutex manual | `jobs/scheduler.ts` (observado: `REGISTRY`, `INTERVALS`, `LOCK_CONN`, `TURN`) | — | (inferido) Funciona hoy; a 2+ instancias el lock serializa pero el intervalo sigue corriendo en cada una (trabajo N× aunque solo una ejecute). Documentar el modelo o mover a un solo líder | Doc o líder | — | Medio (operacional) | P3 |

### F. Auth y límites (verificación de flujos)

| id | concepto | ocurrencias | variaciones | verdad canónica | destino | antes→después | riesgo | prioridad |
|---|---|---|---|---|---|---|---|---|
| F1 | Patrón `recordAsync` (espera) / `clearAsync` (éxito) repetido por endpoint | `verify.ts:239,253`, `recovery.ts:168`, `session-svc.ts` (observado; recovery importa `recordAsync` pero no `clearAsync`: ¿nunca limpia el contador al éxito?) | La duda es el hallazgo: ¿recovery deja la ventana consumida tras éxito? | Envolver en helper `withQuota(policy, key, fn)` que registra y limpia; auditar recovery | `middleware/limits.ts` | 3 patrones→1 + posible bug | Medio (DoS propio o bloqueo legítimo) | P1 |
| F2 | `verify.ts` vs `recovery.ts`: dos flujos pedir+confirmar con `emit`/`consume` pero kinds y expiraciones propios | Ambos archivos (observado en diff) | Comparten `tokens.ts`; difieren en kind/ttl/canal | Verificar que `MAX_CODE_ATTEMPTS=5` y `MAX_ATTEMPTS=5`/`WINDOW_SECS` de limits.ts no sean dos verdades del mismo "5 intentos" | `tokens.ts` vs `limits.ts` | 2→1 o documentar diferencia | Medio (seguridad) | P2 |
| F3 | Tasa de `emit()` sin consumidor visible: 6 call-sites emiten kinds (`email_change`, `phone_change`, `datos_export`, recovery, sesión, verify) | `account-svc.ts:70,136`, `export-data.ts:55`, `recovery.ts:181`, `session-svc.ts:260`, `verify.ts:208` (observado) | — | Matriz kind→emisor→consumidor→ttl en un test de caracterización (si un kind no se consume, es código muerto con tabla) | `backend/tests/tokens.test.ts` | 0→1 matriz | Bajo | P2 |

### G. Frontend (lo medido por jscpd + lectura)

| id | concepto | ocurrencias | variaciones | verdad canónica | destino | antes→después | riesgo | prioridad |
|---|---|---|---|---|---|---|---|---|
| G1 | `Icon.svelte` auto-clon de 92 líneas (registro nombre→path duplicado en el mismo archivo) | (medido jscpd) | — | Una sola tabla + generación (precedente: `rutas.ts`, `all-emojis.ts`) | Mismo archivo o codegen | 92→0 | Bajo | P3 |
| G2 | CSS espejo `feed/+page:436` ↔ `PostExpandido:424` (11 líneas) + auto-clones en `app.css` (9+7+6+21 líneas) | (medido jscpd) | Mismos valores, distintos selectores | Clase utilitaria o token compartido | CSS compartido | 5 clones→0 | Bajo | P3 |
| G3 | Lógica compartida `FeedCard:50` ↔ `PostExpandido:67` (8 líneas TS) y `PostNote:67` ↔ `PostNoteStats:18` (12 líneas) | (medido jscpd) | Mismo concepto, distinto contexto | Función/componente compartido (precedente: `AuthorCard`, `Botonera`) | Compartido | 2→1 por par | Bajo | P3 |
| G4 | Cliente de eventos con doble modelo mental: WS + fallback a polling cada 30s que llama `onFallback` | `lib/events.ts:43-56` (observado: `ESPERAS`, `setInterval 30_000`) | Dos relojes (reconnect creciente + polling fijo) y dos repositorios de verdad (hub WS vs `notify` en DB) | Documentar cuál es fuente (DB) y cuál transporte (WS); el polling debería leer la misma fuente, no ser "otro sistema" | `lib/events.ts` + doc | 2 modelos→1 | Medio (eventos perdidos/duplicados) | P2 |
| G5 | Reintento 429 verificado coherente: el backend manda `Retry-After` vía `cause.retryAfterSecs` (`on-error.ts:73-74`) y `http.ts:186-205` lo consume | Backend + frontend (verificado) | — | Ya coherente | Ninguno | 0→0 (solo documentar) | Ninguno | P4 (cerrado) |

### H. Verificabilidad (la suite de 12 tests tiene huecos medibles)

| id | concepto | ocurrencias | variaciones | verdad canónica | destino | antes→después | riesgo | prioridad |
|---|---|---|---|---|---|---|---|---|
| H1 | Sin test de paridad SQL↔TS de visibilidad (B1) | `backend/tests/` tiene niveles pero no la matriz | — | Matriz 9 niveles × roles contra `visibleTo` (vía EXPLAIN o dataset semilla) y `canSee` | `visibility.test.ts` | 0→1 | Medio | P1 |
| H2 | `agrupaKey` con 11 formatos ad-hoc (`seg:…`, `sol:…`, `acep:…`, `msg:…`, `resuelta:…`, …) | 11 call-sites de `notify` (observado) | Cada uno inventa su formato; colisión = notificación tragada | Constructor `groupKey(tipo, …ids)` + test que fija el formato | `notifications-svc.ts` | 11→1 | Medio (pérdida silenciosa) | P2 |
| H3 | Sin matriz kind→emisor→consumidor de tokens (F3) | 6 `emit()` (observado) | — | Test de caracterización | `tokens.test.ts` | 0→1 | Bajo | P2 |
| H4 | `gen-client --check` y `gen-contracts --check` existen pero D1–D6/I1–I10 no tienen contraparte ejecutable | `docs/consolidacion-contrato.md` vs `scripts/check-*.ts` | Decisiones en prosa, código sin regla | Una `check-decisiones.ts` o ADRs junto al módulo (precedente: checks existentes) | `scripts/` | 0→N reglas | Bajo | P2 |

### I. Vocabulario y residuos (cierre del I8)

| id | concepto | ocurrencias | variaciones | verdad canónica | destino | antes→después | riesgo | prioridad |
|---|---|---|---|---|---|---|---|---|
| I1 | Baseline de 1742 entradas exacto pero sin quema de identificadores internos puros (EVALUADO 2026-10-08: no viable. Piloto `cargar`×23: el matcher marca strings y comentarios (`caida('cargar el feed')`, `// ...recargar...`), que la doctrina exige en español; renombrar `cargarFeed`→`loadFeed` no quema la entrada del archivo. Solo arderían archivos donde la palabra viva SOLO como identificador, una minoría no medida. Se cierra sin quema: el freeze exacto + triage I8 ya es la protección) | `scripts/check-language-baseline.txt` (medido) | Wire/producto (no tocar, decisión I8) vs internos (`cargarFeed`, `cerrar`, `desdeCero`) | Pasadas puntuales por palabra completa con el checker como oráculo (solo `ident===palabra` en líneas de código, nunca strings/comentarios) | Por palabra | 1742→~1690 estimado | Bajo (reversible) | P3 |
| I2 | `hasRole` vive en `message-react.ts` pero es authz genérico usado por posts | `message-react.ts:13` + import en `list-reactions.ts` (observado) | — | Mudar a módulo authz (ver B2) | Authz neutro | 1 reubicación | Bajo | P3 |

## Lo que NO se propone y por qué

- Cursor en vez de OFFSET (medido ronda 2: sin caso).
- Más quema de baseline allá de I1 (decisión I8: wire/producto/comentarios).
- Reescritura del planificador a líder externo (E3: sin evidencia de 2+ instancias hoy).
- Tocar `panel.svelte`/inicio por estética (sin medición §5).
- Nuevas dependencias (cero, por doctrina; todo lo propuesto usa lo existente).

## Registro de ejecución (2026-10-08, rama consolidacion-contrato)

- A1 hecho: imports estáticos en 34 archivos (commit static imports).
- B1/H1 hecho: LEVEL_RULES + test de paridad SQL↔TS.
- B2/I2 hecho: `api/authz.ts` con `siteAdmin()`; `hasRole` eliminado.
- B3 hecho: `api/report-target.ts` con `ownerOfObject()`.
- E1 hecho: `msOf()` en `time.ts` + guardia E7.
- F1 (Icon) hecho: NAMES_ICONO deriva de MAPA.
- C1 hecho: `make-member-decision.ts`.
- C2 hecho: `assertCanSeeWho` + `groupReactors` + `reactors.test.ts`.
- D2 hecho: `aliveRows` en `time.ts`.
- C3 hecho: `SlugParam` compartido.
- D4 hecho: MEDIOS_DIR en `env.ts` + `env.test.ts`.
- E2 hecho: `purgeAccounts` en un DELETE.
- G2 hecho: shimmer en `app.css`.
- G3 parcial hecho: `ReactionProps`/`Reactors` compartidos; el cableado FeedCard↔PostExpandido queda local (guardias distintas, renombrar templates = ceremonia).
- A3 hecho: `touchPost`/`touchMessagePost`/`touchChat` nunca tiran (try/catch dentro con `log.warn`); 3 wrappers eliminados; 2 llamadas desnudas (message-react) ahora seguras.
- F2 hecho: documentada la diferencia (MAX_CODE_ATTEMPTS por token vs cupo recovery por ip; recovery sin clear a propósito).
- F3/H3 hecho: `tokens.test.ts` fija kinds, SINGLE_USE y TTLs.
- H2 hecho: `groupKey()` + `GroupPrefix` + `groupkey.test.ts` (11 formatos).
- C4 hecho: evaluado irreducible (ver fila).
- D3 hecho: `ESPERAS_MS`/`INTERVALO_MS` con unidades; conteos documentados sin unidades.
- G4 hecho: fuente única (DB) documentada en `lib/events.ts`; el doble sondeo
  (store + fallback) unificado en el fallback de events (el store conserva wake-ups).
- E3 hecho: modelo N-instancias documentado en `scheduler.ts` (solo la ganadora ejecuta).
- H4 hecho: D2 y D4 con contraparte ejecutable en `ci-greps.sh` (D1 superada por
  la suite, D3 por gen-client --check, D5 por E7, D6 por telemetry.test).
- I1 hecho: evaluado no viable (el matcher marca strings/comentarios, que la
  doctrina exige en español; renombrar no quema entradas).
- B4 hecho: medido sin caso (Hash Anti Join 2.7ms vs 1.7ms a 10k/1k, con ROLLBACK).
- A2 hecho: evaluado sin ciclos de runtime. El único ciclo estático es
  `mount.ts`↔`middleware/validation.ts` y es `import type` (borrado en
  runtime). Los 3 sospechosos del barrido eran artefactos de `await import`:
  `guards.ts`→`social/index.ts`→`post-ops.ts` no vuelve a guards;
  `laya.ts`→`chat-judge.ts`→`post-judge.ts` (solo tipo) no vuelve;
  `notifications-svc.ts`→`feed-rows.ts`→`post-react.ts` no vuelve.
  Verificado con DFS sobre el grafo de imports: 1 ciclo, type-only.
- E1 hecho: `cleanTokens` unificado. La rama externa borraba
  vencidos+usados+revocados por SQL crudo y la local solo vencidos
  (divergencia silenciosa entre instancias: la externa rompía la ventana
  de gracia y la detección de robo). Canónica = solo vencidos
  (`tokens.cleanTokens`, dueño del módulo); ahora recibe `Db` y el job
  delega siempre con `db(external)`.
- F1 hecho: `recovery.ts` nunca limpiaba el cupo al éxito (verify/ingresar
  sí). Se agregó `clearAsync('recovery', row.payload)` tras el reset:
  el éxito prueba titularidad del email, mismo criterio que verify/ingresar.
  `withQuota` genérico descartado: el doble-cupón de login (id+ip) no
  calza en el molde de clave única; sería abstracción prematura (§1.5).
- G3 cerrado: el único clon restante es auto-clon de 6 líneas en
  `FeedCard.svelte` (fetch reactors vs fetch viewers). Conceptos
  distintos (reacciones vs vistos) con paso extra propio (`sincronizar`);
  unificarlos pide callbacks ≈ líneas ahorradas. DRY es conocimiento,
  no texto (§1.1).

## Orden de ejecución sugerido (2º y 3er orden)

`A2→A1→B1→B2→B3→E1→F1→C1→C2→C3→D1→D2→D4→H1→H2→H3→F2→F3→G4→B4→E2→H4→A3→E3→C4→D3→G1→G2→G3→I1→I2`.
Primero ciclos y privacidad (estructural + seguridad), luego factorías y tiempo,
después verificabilidad, al final estética. Cada paso: caracterización → cambio
atómico → CI → browser-agent si toca UI. (G5 verificado coherente: sin acción.)
