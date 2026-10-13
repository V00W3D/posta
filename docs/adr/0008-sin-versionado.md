# ADR 0008 — Sin /vN; 400 para validación

> **Estado: VIGENTE.** Errores en `backend/src/api/errors.ts` (400 único de validación).

## Contexto

No hay prefijo `/vN` en rutas; `AppError::Validation` mapea a `400 BAD_REQUEST`
(`utils/error.rs`), nunca 422.

## Decisión

Compatibilidad por adición (campos nuevos opcionales, sin romper los existentes) y 400 único
para todo error de entrada. Versionado diferido al dueño.

## Alternativas

- `/v1`, `/v2`: prematuro con un solo cliente; duplica spec y tests.
- 422 para validación semántica: más preciso, pero dos códigos para "tu pedido está mal" confunden al tribunal.

## Consecuencias

- Cambiar implicaría: prefijo de versión y política de deprecación cuando haya clientes externos.
- Hoy: romper compatibilidad exige cambiar spec, cliente y carpeta en el mismo commit.
