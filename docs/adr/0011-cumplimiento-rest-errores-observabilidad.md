# ADR 0011 — Cumplimiento REST/errores/observabilidad: lo aplicado y lo diferido

> **Estado: VIGENTE en criterios, HISTÓRICA en rutas.** Los criterios de cumplimiento siguen valiendo; las rutas `utils/*.rs` y `health.rs` son de la era Rust y ya no existen.

## Contexto

Auditoría de `reglas/reglas-api-rest.md`, `reglas-manejo-de-errores.md` y
`reglas-logging-observabilidad.md` contra `backend/src` (feb-2026).

## Decisión: aplicado (sin romper contratos)

- `AppError::Unavailable` lleva el detalle adentro (se loguea completo, al
  cliente va genérico): preserva la causa (errores-9) y da contexto sin
  reproducir (errores-10, logging-7).
- Niveles corregidos (errores-21, logging-4): 4xx de negocio en `info`,
  429 en `warn`, 5xx en `error`; todo con campos estructurados y
  `request_id` del span.
- Logs estructurados JSON en producción, legibles con `CARGO_MODE=dev`
  (logging-3, logging-23; nivel vía `RUST_LOG` sin redeploy).
- RED mínimo sin dependencias (`utils/metricas.rs`: total, 4xx, 5xx,
  latencia media) + línea `request completado` por request con
  método/ruta/estado/latencia (logging-11, observabilidad REST-23).
- Verificado vivo en código: request-id (middleware + header en respuesta),
  paginación con techo (postas máx 200, admin máx 100), `Location` en 201
  (register, crear posta, borradores), `no-store` global, timeouts
  (30s/120s voz) con 503, `Retry-After` en 429, auditoría
  (`auth.login_ok/fail`, `logout`, `recovery_request`, `role_changed`,
  `user_baja`), PII enmascarada en logs (email/teléfono/códigos/tokens solo
  hash corto), health con liveness (`GET /` 200/503) y `HEAD /`.

## Decisión: diferido (rompería contrato o exige decisión del dueño)

- **400 en vez de 422 para validación semántica** (REST-5): el contrato
  `{error:{code:VALIDATION}}` en 400 está consumido por el frontend y la
  carpeta; migrar a 422 exige versión o ventana de deprecación (REST-8).
- **Envelope propio en vez de `application/problem+json`** (REST-6): el
  cuerpo no trae `type/title/status/instance/requestId` (el request-id viaja
  en header). Cambiarlo rompe clientes; se mantiene con motivo.
- **Sin endpoint `/metricas` ni percentiles** (logging-11/12/13): los
  contadores viven en memoria y la serie fina va por logs. Exponer
  endpoint exige decidir acceso (solo operador) y cardinalidad: decisión
  del dueño.
- **Sin trazas distribuidas ni SLOs/alertas** (logging-14/17/18):
  monolito de una instancia sin operador; sin sampling (logging-10) por
  bajo volumen. Se revisa si aparece segundo servicio o despliegue real.
- **Sin idempotency keys** (REST-15) ni circuit breaker (errores-17): sin
  operaciones con efectos externos duplicables ni dependencias de terceros.

## Consecuencias

- `Unavailable` con detalle es interno: el `match` en `health.rs` y los
  constructores usan la variante con `String`; el mensaje público no cambió.
- Si el dueño aprueba versionado o endpoint de métricas, este ADR se revisa.
