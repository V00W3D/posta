# Despliegue y producción (INFRA-05)

> PENDIENTE del dueño: proveedor, dominio y presupuesto. Nada de esta guía
> elige proveedor ni inventa dominio: donde falta el dato real se deja
> `[COMPLETAR-DOMINIO]` en los archivos de `frontend/static/`.

## Entorno

Validado con Valibot al arrancar (`backend/src/config/env.ts`). En `prod`:

- `FRONTEND_URL` requerida explícita (ej. `https://[COMPLETAR-DOMINIO]`).
- `TOKEN_SECRET` requerido con 32+ caracteres; sin él la app no arranca
  (test: `backend/tests/env-prod.test.ts`).
- `COOKIE_SECURE` defaultea a `1` en prod.

Ver `backend/.env.example` para la lista completa.

## Cookies en producción

Según AUTH-03: cookie `posta_sid` HttpOnly, `Path=/`, `Secure` en prod.
`SameSite=None` si SPA y API viven en sitios distintos; `Lax` si comparten
dominio registrable (`app.` y `api.`). El dominio concreto queda PENDIENTE
del dominio que defina el dueño.

## Despliegue actual: Render + Neon

Un solo servicio web. El backend sirve también el frontend desde `WEB_DIR`
(`backend/src/api/web.ts`), así que hay un dominio, sin CORS y con la cookie
del mismo sitio.

| pieza | proveedor | plan |
|---|---|---|
| app (API + web) | Render, Docker | free |
| base | Neon, PostgreSQL 17 | free |

### Alta por API (sin botones)

Requiere `RENDER_API_KEY` y el `ownerId` de `GET /v1/owners`.

```bash
# 1. Servicio desde el repo, con el Dockerfile de la raíz
curl -s -X POST -H "Authorization: Bearer $RENDER_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"type":"web_service","name":"posta","ownerId":"<owner>",
       "repo":"https://github.com/V00W3D/posta","branch":"main",
       "autoDeploy":"yes","serviceDetails":{"env":"docker","plan":"free",
       "region":"ohio","healthCheckPath":"/health",
       "envSpecificDetails":{"dockerfilePath":"./Dockerfile",
       "dockerContext":"./"},"numInstances":1}}' \
  https://api.render.com/v1/services

# 2. Variables (PUT reemplaza la lista completa)
curl -s -X PUT -H "Authorization: Bearer $RENDER_API_KEY" \
  -H 'Content-Type: application/json' -d @env.json \
  https://api.render.com/v1/services/<servicio>/env-vars

# 3. Deploy (con o sin caché)
curl -s -X POST -H "Authorization: Bearer $RENDER_API_KEY" \
  -H 'Content-Type: application/json' -d '{"clearCache":"clear"}' \
  https://api.render.com/v1/services/<servicio>/deploys
```

### Correo: SMTP está bloqueado en el plan free

El SMTP saliente (25/465/587) no sale desde Render: el log muestra
`ESOCKET` en cada intento y el correo se pierde. La salida es mandar por HTTPS:

```
CANAL=brevo
BREVO_CLAVE=<api key de Brevo>
SMTP_DESDE=Posta <v00w3d@gmail.com>   # remitente verificado en Brevo
```

Brevo da 300 envíos por día gratis y sin tarjeta; hay que verificar el
remitente en su panel (`Senders`). Con `CANAL=email` sigue usando SMTP, que
funciona en local y en cualquier host que no bloquee esos puertos.

Variables del servicio:

```
PG_URL=<connection string de Neon, tal cual>
BUN_MODE=prod
PORT=10000
SESSION_SECRET=<32+ caracteres aleatorios>
FRONTEND_URL=https://<servicio>.onrender.com
COOKIE_SECURE=1
POOL_MAX=5
MEDIOS_DIR=/app/uploads/media
CANAL=email
SMTP_HOST / SMTP_PORT / SMTP_USER / SMTP_DESDE / SMTP_CLAVE
```

### Base en Neon

```bash
neonctl projects create --name posta --org-id <org> --region-id aws-sa-east-1
neonctl connection-string --project-id <proyecto> --org-id <org>
```

Con `PG_URL` en el entorno, `bun run db:migrate` aplica las migraciones contra
Neon (sin `PG_URL` usa las partes `PG_HOST`/`PG_USER`/... locales).

### Límites del plan free

- El servicio **se duerme a los 15 min** sin visitas; el primer acceso tarda
  cerca de un minuto. El cron de `verificarTratos` no corre mientras duerme.
- **Sin volumen**: las fotos subidas viven en el contenedor y se pierden en
  cada deploy. Las que estén en el repo, no.
- 512 MB de RAM y CPU compartida: `POOL_MAX=5` es el techo razonable.

### Alternativa: Railway + Vercel

Vale también Fly/Render para el API y Netlify/Cloudflare para el frontend: lo
que importa es que el **API corra en Bun** (`Bun.serve` y `Bun.file` no existen
en Node) y que la base sea PostgreSQL 16+ (`uuidv7()`).

1. Respaldo: `bun run db:backup` (genera `backups/posta-FECHA.dump`).
2. Migraciones solo hacia adelante: `bun run db:migrate`.
3. Backend: contenedor con `bun run start` (`BUN_MODE=prod`).
4. Frontend: estático (`bun run build` en `frontend/`, servir `build/`).

CI: `.github/workflows/ci.yml` (remoto GitHub) corre en cada PR y bloquea
el merge si falla: tests, typecheck, lint, build, migrate+drift en base
efímera y grep-chequeos. Local: `bun run ci`.

## Receta concreta: Railway (API + Postgres) y Vercel (frontend)

Vale también Fly/Render para el API y Netlify/Cloudflare para el frontend: lo
que importa es que el **API corra en Bun** (`Bun.serve` y `Bun.file` no existen
en Node) y que la base sea PostgreSQL 16+ (`uuidv7()`).

### 1. Backend en Railway

1. Nuevo proyecto → *Deploy from repo* → servicio con **Root Directory**
   `backend`. Railway detecta el `Dockerfile` y lo construye solo.
2. Agregar **PostgreSQL** al proyecto. Railway expone `DATABASE_URL`; el
   backend quiere `PG_URL`, así que en *Variables* del servicio:
   `PG_URL=${{Postgres.DATABASE_URL}}`.
3. Variables mínimas:

   ```
   BUN_MODE=prod
   FRONTEND_URL=https://<tu-frontend>          # lista separada por coma si hay más
   COOKIE_SECURE=1
   MEDIOS_DIR=/data/medios
   ```

   Y las de correo si querés que salgan los mails: `CANAL=smtp`,
   `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_DESDE`, `SMTP_CLAVE`.
4. **Volumen**: agregar un volumen montado en `/data`. Sin esto, las fotos
   subidas desaparecen en cada deploy (el disco del contenedor es efímero).
5. El `Dockerfile` corre `db:migrate` al arrancar; no hace falta paso manual.
6. *Settings → Networking → Generate Domain*: `https://<api>.up.railway.app`
   o un subdominio propio.

### 2. Frontend en Vercel

1. Importar el repo → **Root Directory** `frontend`. Framework: *SvelteKit*.
   El adapter es `adapter-static`, así que el resultado es SPA con
   `fallback: index.html`.
2. *Environment Variables* (Build):
   `VITE_API_URL=https://<api>.up.railway.app`
   Se hornea en el build: si cambia la URL del API, hay que redeployar.
3. Deploy. El `build/` sale como sitio estático.

### 3. Cerrar el círculo

Volver a Railway y dejar `FRONTEND_URL=https://<frontend>.vercel.app`, luego
redeploy del API. Es el único orden que evita el 403 por origen.

### Trampas que ya costaron tiempo

| síntoma | causa |
|---|---|
| Login 201 y `/me` 401 en la pantalla siguiente | la cookie salió `Secure` por http, o `SameSite=Lax` con SPA y API en sitios distintos. Con https y `COOKIE_SECURE=1` el código ya pone `SameSite=None`. |
| `POST` responde 403 | el `Origin` no está en `FRONTEND_URL`. Es una lista: acepta varios separados por coma. |
| `Idempotency-Key inválida: mandá un uuid v4` | `crypto.randomUUID` no existe fuera de contexto seguro; ya se arma con `getRandomValues`. |
| Fotos que desaparecen tras un deploy | falta el volumen en `MEDIOS_DIR`. |
| El QR del login no abre nada en el teléfono | el QR se generó con `localhost`; hay que abrir la app desde el dominio público. |

### Antes de publicar

- `bun run db:backup` y probar la restauración en una base limpia.
- Revisar `grep -rn COMPLETAR frontend/static` y poner el dominio real.
- Los correos salen por SMTP: usar una contraseña de aplicación, no la del
  correo.

## Respaldos

- Diario: cron del proveedor (PENDIENTE) corriendo `bun run db:backup`.
- Restauración probada: crear base limpia, `PG_DB=posta_limpia bun run
  db:restore backups/<dump>`, levantar la app contra ella y verificar
  login + feed. Registrar fecha y resultado en el commit o bitácora.

## `[COMPLETAR-DOMINIO]`

`grep -rn COMPLETAR frontend/static` hoy encuentra marcadores (robots,
sitemap, llms, humans, security). Quedan a propósito: el dominio y los
contactos reales los define el dueño. No inventar.
