# AGENTS.md — Posta

Posta — tu terreno propio en una ciudad compartida: publicás lo tuyo y te visitan. La gente publica «postas» (lo que venden, buscan, encontraron o quieren avisar). Es el TFI de la TUP (UTN-FRT, Plan 2024) de Navarro, Victor Leandro. La descripción para personas está en `README.md`; acá va solo lo que el código no deja ver y lo que un agente suele hacer mal.

## Estructura

- `backend/`: API REST en TypeScript (Bun), Hono + Drizzle + Valibot, PostgreSQL. Ver `backend/README.md`.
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
| `backend/` | `bun run dev` | API en `127.0.0.1:8081` (necesita `backend/.env`, copiar de `.env.example`) |
| `backend/` | `bun test` | Tests (`backend/tests/*.test.ts`; contrato-db salta sin `TEST_PG_DB`) |
| raíz | migraciones Drizzle 0001–0003 (`backend/src/schema.ts` es solo espejo) | Crear la base. **Revisar qué pisa cada migración antes de correrla** (ver «Nunca») |

## Estado real: no afirmes lo que no está

Implementado (fuente de verdad: contratos registrados en `backend/src/api/index.ts` = 160 + `HEAD /` = 161, medido el 01/10/2026; 29 tablas en `backend/src/schema.ts`: 32 de auth —`POST /register` (201 usuario público sin token, + cookie `posta_sid`), `POST /login` (200 `{user_id,username}` + cookie `posta_sid`, sin token en body), `POST /logout` (200 idempotente), `GET /auth/me`, 4× `POST /verify/...`, 2× `POST /recovery/...`, 3× sesiones (`GET /me/sesiones`, `DELETE /me/sesiones`, `DELETE /me/sesiones/{familia}`), `PATCH /me/password`, 3× email, `PATCH /me/phone`, `DELETE /me` (baja), 2× ajustes, 4× datos/exportar— + 23 de postas —`GET /postas`, `GET /postas/{id}` (+1 vista), `POST /postas`, `PATCH /postas/{id}`, `PATCH /postas/{id}/resolver`, `DELETE /postas/{id}`, `GET+POST /postas/{id}/mensajes` (chat), `PATCH+DELETE /postas/{id}/mensajes/{mensajeId}`, `POST /postas/{id}/encuentro` (lector por reglas, sin modelos), `POST /postas/{id}/adherir`, `DELETE /postas/{id}/adherir/{tipo}`, `POST+DELETE /postas/{id}/guardar`, `POST /reportes`, `GET /compartir/postas/{id}`, `GET /cuenta/guardados`, `GET /categorias`, `GET /plantillas/{categoria}` (sin `PATCH /postas/{id}/posicion`: se eliminó con las columnas `pos_x/pos_y`)— + 16 de grupos —`POST /grupos`, `GET/PATCH/DELETE /grupos/{slug}`, `POST /solicitar`, `POST /invitar`, `POST /aceptar`, `POST /rechazar`, `DELETE /salir`, `DELETE /miembros/{username}`, `PATCH /miembros/{username}`, `POST /transferir`, `GET /miembros`, `GET /membresia`— + 13 de admin —`GET /admin/users`, `PATCH /admin/users/{id}/rol`, `DELETE /admin/users/{id}`, `PATCH /admin/users/{id}/restaurar`, `GET /admin/reportes`, `PATCH /admin/reportes/{id}`, `GET /admin/moderacion`, `POST /admin/moderacion/actuar`, `POST /admin/moderacion/levantar`, `POST /admin/categorias`, `PATCH /admin/categorias/{slug}/desactivar`, `GET /admin/auditoria`— + 38 de social —seguir (`POST+DELETE /usuarios/{username}/seguir`, `GET /vinculo`, `POST+DELETE /cercano`, `GET /seguidores`, `/seguidos`, `/contadores`, `GET /solicitudes`, `POST /solicitudes/{username}/aceptar|rechazar`), bloqueo/silencio (`POST+DELETE /bloquear`, `/silenciar`, `GET /cuenta/bloqueados`, `/cuenta/silenciados`), notificaciones (`GET /notificaciones`, `/contador`, `PATCH /:id/leida`, `POST /leer-todas`) y directos (`GET /mensajes`, `GET+POST /mensajes/directos/...`, `PATCH+DELETE /mensajes/{id}`, `POST /leido`, `PATCH /estado`)— + 2 de medios (`POST /medios`, `GET /medios/{id}`) + 4 de legales (`GET /terminos`, `/privacidad`, `/normas`, `POST /me/terminos`) + 1 de eventos (`GET /eventos`, WebSocket JSON)— + 28 de mundo —`GET /feed`, `GET /world/plots` (por rectángulo) + `/resumen` + `/vecinas`, `GET /mapa/sugerencias`, `PATCH+GET /cuenta/foto`, `PATCH+GET /cuenta/bio`, `PATCH+GET /cuenta/nombres`, `GET /cuenta/atributos`, `PUT /cuenta/atributos`, `GET /usuarios/:username/atributos`, `GET /usuarios/:username/perfil`, `GET /mapa/claves`, `GET /mapa/valores`, `GET /mapa/buscar` (sin renombre: las cajas no tienen nombre)— + `GET /` y `HEAD /` de salud (liveness puro) + `GET /lista` de readiness (DB) + `GET /metricas` (red interna) + `GET /openapi.json` (cobertura total: las 160 rutas método+path): registro (201 usuario público sin token, + cookie); login con username o email (sesión en cookie HttpOnly `posta_sid`, tabla única `tokens`, sin token en el cuerpo ni endpoint de refresco); logout con revocación de familia; verificación de email/teléfono con código de 6 dígitos (15 min, canales de mentira al log, sin SMTP/SMS real); recupero conectado (`/account-recovery` y `/account-recovery/reset?token=` contra `POST /recovery/*`); ciudad por parcelas persistentes (cada usuario/grupo en su caja); salud en objeto plano; cliente web con raíz que redirige al feed; mapa en `/mapa` (ciudad iso con perfiles de user) y feed clásico en `/feed`, formulario con mapa y panel admin en `/admin`; carpeta TFI en `/carpeta`. Sin borradores ni voz: la ruta `/agente` se dio de baja en el frontend, no hay endpoints de borradores ni de voz en el backend y las tablas `posta_borradores`/`posta_borrador_mensajes` se eliminaron (FUND-07).

**No existe** (no lo describas como funcional en README, carpeta ni comentarios):

- Agente de IA por voz o imagen (sin transcripción ni endpoints de voz; las tablas de borradores se eliminaron en FUND-07).
- Empaquetado con Tauri. No hay `frontend/src-tauri/`.
- Privacidad por grupos finos y vínculos entre usuarios (en diseño; los grupos con caja compartida sí existen).

Si tu cambio altera algo de esta lista, actualizá `README.md`, la carpeta y este archivo en el mismo commit (skill `sincronizar-docs-con-codigo`).

## Reglas de código (resumen; detalle en tasks.md 00-PROTOCOLO §10)

- **RC-01 · Sin clases.** Prohibido `class/extends/implements/super/this`. Solo instanciar (`new Map()`).
- **RC-02 · Solo flechas.** `const f = () => {}`; prohibido `function` y métodos abreviados.
- **RC-03 · `type`, nunca `interface`** (salvo aumento de framework en `*.d.ts` comentado).
- **RC-04 · Código 100% en inglés** (identificadores, archivos, tablas/columnas, rutas, JSON, enums). Español solo en comentarios, logs y textos visibles. Wire en español (ver 97-NOMBRES-EN-CODIGO).
- **RC-05 · JSDoc en español** en todo exportado; `bun run docs:code` falla si falta.
- **RC-06 · OpenAPI 3.1** generado desde esquemas Valibot, visible con Scalar en `/docs`.

## Reglas

1. **Veracidad académica.** Es un TFI que se defiende oralmente y el tribunal puede abrir el repo. Nada en README, carpeta o comentarios debe afirmar algo que el código no haga.
2. **No inventes datos.** Nombres, fechas, horas, legajos, correos, dominios y cifras que no estén en el repo o en `docs/tfi/` se dejan como `[COMPLETAR: qué falta]`. Las cifras (tests, endpoints, tablas) se recalculan al momento; no se copian de memoria.
3. **Cabecera de archivo** en todo archivo nuevo. SQL y TS de scripts: comentario con `TYPE` (`Functional`, `Contract` o `Declarative/Data`), `ROLE`, `RESPONSIBILITY` y `MAIN OPERATION` o `DEFINES`. El backend en TypeScript documenta con el mismo estilo (ver `backend/README.md`). Módulos y componentes del frontend: JSDoc con `@module` o `@component` y `@description`. Copiá el estilo del archivo vecino.
4. **Idioma:** español rioplatense en comentarios, interfaz, documentación y commits. Los identificadores mezclan español (`posta`, `categorias`) e inglés (`users`, `sessions`) por historia: seguí el patrón del archivo vecino y no renombres.
5. **Cambios mínimos y commits con motivo.** Un propósito por commit, en español, explicando qué y por qué.
6. **Dependencias:** no agregues ninguna sin justificarla en el commit y reflejarla en la sección de tecnologías de la carpeta. El TFI pide código propio.
7. **Alcance:** no toques `backend/` en tareas de frontend o documentación, ni al revés, salvo pedido explícito.

## Nunca

- Commitear `.env` (`.env.example` sí).
- Correr migraciones contra una base con datos que importen sin revisar qué pisan.
- Activar `CARGO_MODE=dev` ni usar el header `X-Dev-User` fuera de desarrollo (herencia del backend Rust; el backend-ts lo ignora).
- Guardar contraseñas o tokens en claro. Contraseñas con Argon2 (`Bun.password`) y tokens de sesión con hash; no cambiar sin pedido.
- Usar consultas fuera de Drizzle. Las consultas van con el schema de `backend/src/schema.ts` (ver `backend/README.md`).
- Escribir en `docs/tfi/*.pdf`: son material de la facultad.

## Archivos para la web y para agentes

`frontend/static/` publica `robots.txt`, `sitemap.xml`, `llms.txt`, `humans.txt` y `.well-known/security.txt`. Llevan `[COMPLETAR-DOMINIO]` y datos de contacto pendientes: **no los inventes**. Buscá con `grep -rn COMPLETAR frontend/static` antes de desplegar.

## Skills (`.agents/skills/`)

- `sincronizar-docs-con-codigo`: recalcular cifras y alinear README, carpeta y archivos web con lo que el código hace.
- `redactar-carpeta-tfi`: reglas de contenido y estilo de la carpeta académica.
- `verificar-carpeta-pdf`: generar el PDF de la carpeta y auditarlo página por página.
