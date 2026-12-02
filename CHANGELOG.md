# Posta — Registro de cambios

Versionado por fecha (CalVer simple): cada versión se nombra `AAAA.MM.DD`
según el día de sus commits más nuevos, de más nueva a más vieja. No hay
versiones semánticas separadas: el proyecto aún no tiene releases públicos
y la fecha alcanza para ordenar qué cambió y cuándo. Cada entrada cura los
commits del día en temas (nuevo / incompatible / correcciones), no es un
volcado del `git log`.

## 2026.10.10 — Simplificación por recurso (menos archivos, misma API)

- **Correcciones:** backend 233→82 archivos y frontend 288→251 sin cambiar
  ningún contrato: un recurso = un archivo (ej: `posts/writing.ts`,
  `social/ties.ts`, `lib/utils.ts`). Scripts y chequeos ya corrían por
  subcomando (`carpeta.ts`, `check.ts`, `gen.ts`).
- **Incompatible:** `api/errors/` (6 archivos) → `api/errors.ts`; regla de
  capas escrita en el README (los servicios nunca importan middleware:
  `auth/session.ts` vs `auth/access.ts`).
- **Docs:** árbol de arquitectura del README sincerado a la estructura real.

## 2026.09.28 — Pulido de identidad y docs sinceras

- **Correcciones:** lenguaje mundo en toda la UI (adiós cartelera/tablón/vecinos: mundo, feed, terreno, casa, user); métricas al día (150 frontend, 54 backend); llms.txt y sitemap con rutas reales; refresh acepta gemelo loopback tras recarga; E2E migrado a world/inicio (9 aserciones en verde).

## 2026.09.27 — Baja del backend Rust y de voz/borradores (frontend + docs)

- **Incompatible:** el backend Rust se dio de baja; el único backend es
  `backend/` (TypeScript, Hono + Drizzle + Valibot, puerto 8081). El
  frontend apunta por defecto a `http://127.0.0.1:8081` (`core/http.ts`,
  `.env.example`, smoke E2E).
- **Incompatible:** baja de la ruta `/agente` del frontend (página,
  `features/agente/api.ts` y `audio.ts`); no hay endpoints de borradores
  ni de voz en el backend. Las tablas `posta_borradores` y
  `posta_borrador_mensajes` siguen reservadas en el schema, sin uso.
- **Docs:** AGENTS raíz, README, `llms.txt` y carpeta sincerados a
  31 rutas reales (10 auth + 14 postas + 3 admin + 3 salud + openapi.json),
  17 tablas, sin vistas/funciones/triggers; Candle/hound/tokenizers pasan
  a previstas en la carpeta.
- **Workspaces:** `backend-ts/` se renombró a `backend/` (Bun workspaces:
  backend, frontend, shared).

## 2026.09.27 — Baja del tablero en vivo y de `crypto.ts` (backend-ts + frontend)

- **Incompatible:** eliminado `GET /tablero/vivo` de backend-ts (ruta,
  controlador, hub `tablero.ts` y `difundir` en 4 servicios, que ya no
  emiten eventos); el frontend ya no abre websocket (fuera cliente `vivo.ts`,
  presencia, actividad, halo de manos ajenas, reconexión, indicador "en vivo"
  y campanita). El tablón sigue con drag, pilas, zoom, minimapa y lista.
- **Incompatible:** borrado `backend-ts/src/crypto.ts`; cada servicio de auth
  usa `Bun.password` (Argon2) y `node:crypto` (SHA-256/UUID) directo, sin
  capa intermedia. Comportamiento idéntico (mismos hashes y tokens).
- **Resuelto:** `metricas.ts`, la carpeta y el AGENTS raíz ya cuentan 31 rutas reales del backend-ts (ver entrada 2026.09.27 de voz/borradores).
- **Baja en Rust:** eliminado `GET /tablero/vivo` de backend/ (ruta,
  controlador `vivo.rs`, hub `services/vivo.rs` y emisiones en crear,
  posicion, resolver y borrar, que ya no publican eventos); fuera `actix-ws`
  de Cargo.toml (`futures-util` sigue: la usan los middlewares de timeouts
  y request-id), el cupo WS de `limites.rs` y `origen_permitido` del config.
  35 rutas; sin migración (el hub era broadcast en memoria).

## 2026.09.27 — Baja de la reserva de postas

- **Incompatible:** eliminado `PATCH /postas/{id}/reservar` (el modelo es
  chat con el vendedor, sin reserva); 36 rutas; fuera el campo `reservada`,
  las columnas `reservada_por`/`reservada_at` (migración 0004 reversible) y
  los botones/badges de reserva del frontend.
- **Correcciones:** test de carrera de reserva eliminado; métricas y carpeta
  (anexo de endpoints) alineadas.

## 2026.09.27 — Reglas cumplidas y CI en verde

- **Nuevo:** request-id correlacionable (header + `ApiError.requestId`);
  paginación con `X-Total-Count`/`X-Has-More`; `GET /lista` (readiness) y
  `/` como liveness puro; log de queries lentas; `Origin` validado en el
  handshake WS; tope de frame WS; E2E con sesión/publicar/logout; tests de
  migraciones y de contratos HTTP.
- **Incompatible:** 36 rutas (suma `/lista`); `ApiError` suma `requestId`.
- **Correcciones:** flaky de contratos (serie con lock); lints Rust 1.98;
  audit con excepciones documentadas; CORS credentials que bloqueaba al
  tablero; CI e2e con precompilación; `X-Dev-User` fantasma eliminado.

## 2026.09.26 — Endurecimiento de producción y CI

- **Nuevo:** alta con `Idempotency-Key`; CORS con credenciales; smoke E2E en CI.
- **Nuevo:** pipeline CI (backend + frontend), job de auditoría de
  dependencias y lints de Rust 1.98 en cero.
- **Incompatible:** producción fail-closed; configuración única sin
  `X-Dev-User` fantasma; sesiones cortas (access 15 min + refresh HttpOnly
  con reuso que revoca la familia); recovery invalida el refresh; `no-store`
  global; rate-limit por IP; timeouts y cupo de websocket.
- **Correcciones:** websocket con `seq` + resync y autoría atómica;
  migraciones reversibles con baseline; ADRs 0001–0012 y reglas de índices,
  RED, rollback y límites.

## 2026.09.25 — Tablero vivo en tiempo real

- **Nuevo:** tablón libre en `/tablero` (drag con persistencia, pilas, zoom,
  minimapa, tour, compartir, modo limpio) y canal `GET /tablero/vivo` por
  websocket (movida/creada/resuelta/borrada).
- **Nuevo:** mover solo el autor (403 ajeno), mini-mapa de Google en el
  dorso, papelitos con Pin y tinta AA según fondo.
- **Correcciones:** carreras de presencia, skips de tests, links y
  virtualización del tablero; docs sinceradas a 35 rutas.

## 2026.09.24 — Voz, agente conversacional y cuentas completas

- **Nuevo:** `POST /voz/transcribir` (Whisper tiny local) y página `/agente`;
  motor conversacional de borradores con chat, voz y vista previa; chat por
  posta con IA lectora que propone sin ejecutar.
- **Nuevo:** registro con sexo y teléfono opcional; clave fuerte de 5 reglas
  verificada en backend y frontend; panel admin y recuperación de cuenta de
  punta a punta.
- **Correcciones:** venta endurecida (foto + zona obligatorias, reserva con
  expiración); zonas globales por catálogo; `dump.md` fuera del repo.

## 2026.09.23 — Backend legible y OpenAPI veraz

- **Nuevo:** especificación OpenAPI generada del registro único de rutas +
  Scalar en `/docs`; errores que viajan por `?` hasta un `From` único.
- **Correcciones:** pasada de legibilidad completa (auth en
  contracts/services/controllers, micro-ORM sin duplicación, SQL con
  parámetros, inglés uniforme, cero duplicaciones en utils); salud
  colapsada a un módulo; docs sincronizadas con el código.

## 2026.09.20 — Rework a actix + tokio-postgres

- **Incompatible:** backend reescrito a actix-web 4 con tokio-postgres
  nativo; consultas sin macros (`db::query/query_one/query_opt/execute`).
- **Correcciones:** `POST /crear-cuenta` funcionando, cero warnings, logs con
  colores y lista de endpoints al arranque.

## 2026.09.19 — Carpeta TFI en la web

- **Nuevo:** ruta `/carpeta` con contenido tipado por sección, paginación A4
  real con Paged.js, membrete UTN y PDF descargable; auditoría con
  diagramas y capturas reales.
- **Correcciones:** bug de keys en listas y estado del arte documentado.

## 2026.09.18 — Auditorías externas de seguridad

- **Correcciones:** bloqueantes de backend (tokens, nombres `posta*`,
  limpieza) y raíces de frontend según dos auditorías externas; arquitectura
  por capas sin macros ni boilerplate.

## 2026.09.16 — Esqueleto del MVP

- **Nuevo:** servidor inicial, CRUD de carteles, cartelera conectada a la
  API real, zona verificada con mapa, categorías desde catálogo, diseño base
  con sistema de diseño modular y suite de tests con `bun run verify`.
