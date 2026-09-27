# AGENTS.md — Posta

Cartelera comunitaria digital hiperlocal: los vecinos publican «postas» (lo que venden, buscan, encontraron o quieren avisar). Es el TFI de la TUP (UTN-FRT, Plan 2024) de Navarro, Victor Leandro. La descripción para personas está en `README.md`; acá va solo lo que el código no deja ver y lo que un agente suele hacer mal.

## Estructura

- `backend/`: API REST en Rust (edición 2024), actix-web 4, tokio-postgres, PostgreSQL. Ver `backend/AGENTS.md`.
- `frontend/`: SvelteKit 2, Svelte 5 (runes) y Tailwind 4, SPA estática. Ver `frontend/AGENTS.md`.
- `docs/tfi/`: PDFs institucionales del TFI y `_extracto.md` (estructura de la carpeta según la guía).
- `.agents/skills/`: procedimientos repetibles (lista al final).

Los archivos `AGENTS.md` anidados son más específicos: el más cercano al archivo que editás gana.

## Comandos

| Dónde | Comando | Qué hace |
|---|---|---|
| `frontend/` | `bun install` | Instala dependencias |
| `frontend/` | `bun run dev` | Servidor de desarrollo en el puerto 1420 (`--host`) |
| `frontend/` | `bun run verify` | Tests, `svelte-check`, `oxlint` y build. **Correrlo antes de dar algo por terminado** |
| `frontend/` | `bun run test` / `check` / `lint` / `build` | Cada paso por separado |
| `frontend/` | `bun run carpeta:pdf` / `carpeta:verificar` / `carpeta:diagramas` | Carpeta TFI: generar el PDF, auditarlo, renderizar diagramas |
| `backend/` | `cargo run` | API en `127.0.0.1:8080` (necesita `backend/.env`, copiar de `.env.example`) |
| `backend/` | `cargo test` | Tests unitarios (viven junto al código, en `#[cfg(test)]`) |
| raíz | `psql "$DATABASE_URL" -f backend/sql/schema.sql` y luego `seed.sql` | Crear la base. **`schema.sql` es destructivo** (ver «Nunca») |

## Estado real: no afirmes lo que no está

Implementado (fuente de verdad: `backend/src/utils/routes.rs::all_routes()` = 37 entradas: 10 de auth —`POST /register` (201 solo `{user_id}`), `POST /login` (devuelve `{token, user_id, username}`), `POST /logout`, `POST /auth/refresh`, 4× `POST /verify/...`, 2× `POST /recovery/...`— + 16 de postas —`GET /postas`, `GET /postas/{id}`, `POST /postas`, `PATCH /postas/{id}`, `PATCH /postas/{id}/posicion` (solo autor, 403 ajeno), `PATCH /postas/{id}/resolver`, `PATCH /postas/{id}/reservar`, `DELETE /postas/{id}`, `GET /tablero/vivo` (websocket solo lectura: movida/creada/resuelta/borrada), `GET+POST /postas/{id}/mensajes` (chat), `POST /postas/{id}/encuentro` (lector IA), `GET /categorias`, `GET /plantillas/{categoria}`, `GET /zona/verificar`, `GET /zonas`— + 4 de borradores (motor conversacional) + 1 de voz —`POST /voz/transcribir` (sesión, WAV crudo → texto Whisper tiny local, 200; 413 >10 MB, 503 sin `VOZ_MODEL`)— + 3 de admin —`GET /admin/users`, `PATCH /admin/users/{id}/rol`, `DELETE /admin/users/{id}`— + `GET /` y `HEAD /` de salud (liveness puro) + `GET /lista` de readiness (DB): registro (sin token, solo `{user_id}`); login con username o email (sesión de 30 días, token portador); logout con revocación; verificación de email/teléfono con código de 6 dígitos (15 min, canales de mentira al log, sin SMTP/SMS real); salud en objeto plano; cliente web con landing, tablón libre en `/tablero` (drag, pilas, zoom, minimapa, tiempo real por websocket), formulario con mapa, panel admin en `/admin` y página de voz en `/agente`; carpeta TFI en `/carpeta`.

**No existe** (no lo describas como funcional en README, carpeta ni comentarios):

- Agente de IA por voz o imagen (hay transcripción Whisper tiny local, pero sin agente ni visión). Solo hay tablas `posta_borradores*` reservadas.
- Empaquetado con Tauri. No hay `frontend/src-tauri/`.
- Conexión de `/account-recovery` con el endpoint de recovery (placeholder honesto).
- Privacidad por grupos y vínculos entre usuarios (en diseño).

Si tu cambio altera algo de esta lista, actualizá `README.md`, la carpeta y este archivo en el mismo commit (skill `sincronizar-docs-con-codigo`).

## Reglas

1. **Veracidad académica.** Es un TFI que se defiende oralmente y el tribunal puede abrir el repo. Nada en README, carpeta o comentarios debe afirmar algo que el código no haga.
2. **No inventes datos.** Nombres, fechas, horas, legajos, correos, dominios y cifras que no estén en el repo o en `docs/tfi/` se dejan como `[COMPLETAR: qué falta]`. Las cifras (tests, endpoints, tablas) se recalculan al momento; no se copian de memoria.
3. **Cabecera de archivo** en todo archivo nuevo. SQL y TS de scripts: comentario con `TYPE` (`Functional`, `Contract` o `Declarative/Data`), `ROLE`, `RESPONSIBILITY` y `MAIN OPERATION` o `DEFINES`. El backend en Rust documenta con rustdoc según su `AGENTS.md` (sin cabeceras `TYPE/ROLE`). Módulos y componentes del frontend: JSDoc con `@module` o `@component` y `@description`. Copiá el estilo del archivo vecino.
4. **Idioma:** español rioplatense en comentarios, interfaz, documentación y commits. Los identificadores mezclan español (`posta`, `categorias`) e inglés (`users`, `sessions`) por historia: seguí el patrón del archivo vecino y no renombres.
5. **Cambios mínimos y commits con motivo.** Un propósito por commit, en español, explicando qué y por qué.
6. **Dependencias:** no agregues ninguna sin justificarla en el commit y reflejarla en la sección de tecnologías de la carpeta. El TFI pide código propio.
7. **Alcance:** no toques `backend/` en tareas de frontend o documentación, ni al revés, salvo pedido explícito.

## Nunca

- Commitear `.env` (`.env.example` sí).
- Correr `backend/sql/schema.sql` contra una base con datos que importen: hace `DROP ... CASCADE` de todo.
- Activar `CARGO_MODE=dev` ni usar el header `X-Dev-User` fuera de desarrollo.
- Guardar contraseñas o tokens en claro. Contraseñas con Argon2 y tokens de sesión con hash (`backend/src/utils/crypto.rs`); no cambiar sin pedido.
- Usar macros de consulta (`sqlx::query!` y similares). Las consultas van con `db::query/query_one/query_opt/execute` nativos (ver `backend/AGENTS.md`).
- Escribir en `docs/tfi/*.pdf`: son material de la facultad.

## Archivos para la web y para agentes

`frontend/static/` publica `robots.txt`, `sitemap.xml`, `llms.txt`, `humans.txt` y `.well-known/security.txt`. Llevan `[COMPLETAR-DOMINIO]` y datos de contacto pendientes: **no los inventes**. Buscá con `grep -rn COMPLETAR frontend/static` antes de desplegar.

## Skills (`.agents/skills/`)

- `nuevo-caso-de-uso-backend`: agregar o cambiar un endpoint (contrato, handler, montaje, tests).
- `sincronizar-docs-con-codigo`: recalcular cifras y alinear README, carpeta y archivos web con lo que el código hace.
- `redactar-carpeta-tfi`: reglas de contenido y estilo de la carpeta académica.
- `verificar-carpeta-pdf`: generar el PDF de la carpeta y auditarlo página por página.
