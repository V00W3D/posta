# ADR 0010 — Reglas que NO aplican (con motivo)

> **Estado: VIGENTE.**

## Contexto

Algunas reglas de seguridad/operación habituales no tienen sentido en el
alcance actual de Posta (TFI de un solo despliegue, monolito, sin
integraciones de terceros). Se listan para no auditarlas como faltantes.

## Decisión

No aplican, con motivo:

- MFA: TFI sin segundo factor; solo login con contraseña + verificación de
  email/teléfono por código (canales de mentira al log).
- ETag/If-Match: API sin caché ni edición concurrente del mismo recurso,
  salvo reservar con condición atómica ya existente.
- DAST/pentest periódico: sin staging, solo CI.
- Backups automáticos: sin operador/infra definida (ver ADR-0009: solo
  recomendación de `pg_dump` externo).
- Rollback automatizado: sin despliegue definido.
- Seguridad servicio-a-servicio: monolito de una sola instancia.
- Multi-dispositivo cerrar-todo: diferido (las sesiones opacas de 30 días,
  ADR-0002, se revocan por token, no en bloque).
- Scopes granulares de terceros: sin integraciones de terceros.

## Consecuencias

- Si aparece staging, operador, despliegue o integraciones, este ADR se
  revisa y las reglas correspondientes pasan a exigibles.
