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

## Despliegue

1. Respaldo: `bun run db:backup` (genera `backups/posta-FECHA.dump`).
2. Migraciones solo hacia adelante: `bun run db:migrate`.
3. Backend: contenedor con `bun run start` (`BUN_MODE=prod`).
4. Frontend: estático (`bun run build` en `frontend/`, servir `build/`).

CI: `.github/workflows/ci.yml` (remoto GitHub) corre en cada PR y bloquea
el merge si falla: tests, typecheck, lint, build, migrate+drift en base
efímera y grep-chequeos. Local: `bun run ci`.

## Respaldos

- Diario: cron del proveedor (PENDIENTE) corriendo `bun run db:backup`.
- Restauración probada: crear base limpia, `PG_DB=posta_limpia bun run
  db:restore backups/<dump>`, levantar la app contra ella y verificar
  login + feed. Registrar fecha y resultado en el commit o bitácora.

## `[COMPLETAR-DOMINIO]`

`grep -rn COMPLETAR frontend/static` hoy encuentra marcadores (robots,
sitemap, llms, humans, security). Quedan a propósito: el dominio y los
contactos reales los define el dueño. No inventar.
