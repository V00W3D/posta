# ADR-0012: Puesta a punto de producción

> **Estado: VIGENTE (objetivo).** Bloqueada por estado en memoria (ADR-0004/0007); el rework R1 la desbloquea.

## Estado

Aceptado (pendientes del dueño abajo).

## Contexto

El backend arranca con defaults de desarrollo (loopback, CORS local,
cookie sin `Secure`, logs legibles en dev). Para producción real falta
cerrar la brecha entre "corre en local" y "expuesto a internet".

## Decisión

- `CARGO_MODE` estricto: solo `dev` activa desarrollo; valor raro frena el
  arranque (fail closed) y el banner grita `MODO DEV`.
- Defaults seguros: sin wildcard CORS, `BIND_ADDR` loopback, `COOKIE_SECURE=0`
  solo con bind local; el arranque advierte si CORS permite todo o si la
  cookie viajaría sin `Secure` en bind remoto.
- `DATABASE_URL` ausente frena el arranque con mensaje claro (ya existía en
  `Config::load`, se mantiene).
- `X-Dev-User`: no existe en el código (solo mención en `backend/AGENTS.md`);
  imposible de explotar. Si algún día se agrega, solo bajo `is_dev`.

## Qué falta para producción real (pendiente del dueño)

- **TLS/WSS**: certificado y terminación TLS (o proxy inverso); sin esto ni
  `COOKIE_SECURE=1` ni WSS tienen sentido.
- **Backups**: política y runbook de backup/restore de Postgres (RPO/RTO);
  probar una restauración antes del primer deploy real.
- **Rollback**: procedimiento ensayado (artefacto anterior + migraciones
  reversibles `down`).
- **DAST**: escaneo dinámico contra staging antes del primer release público.
- **Contacto de seguridad**: `security.txt` con contacto real —
  [COMPLETAR: email o URL de contacto del responsable].
- **Dominio real**: `CORS_ORIGINS` y `security.txt` esperan el dominio final —
  [COMPLETAR: dominio público de Posta].
