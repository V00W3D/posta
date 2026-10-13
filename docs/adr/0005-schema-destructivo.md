# ADR 0005 — migraciones versionadas reversibles (antes: schema.sql destructivo)

> **Estado: HISTÓRICA (era Rust).** Las migraciones hoy son drizzle en `backend/drizzle/*.sql` (`bun --filter posta-backend db:migrate`); no hay `schema.sql` destructivo ni runner `cargo migrar`. Se conserva por trazabilidad.

## Contexto

`backend/sql/schema.sql` hacía `DROP ... CASCADE` y recreaba todo; `seed.sql` es idempotente
(`ON CONFLICT DO NOTHING`) sin DDL (`backend/AGENTS.md`). Con datos reales eso no sirve.

## Decisión

Sí hay migraciones: `backend/sql/migraciones/` con archivos `NNNN_nombre.up.sql` +
`.down.sql` (baseline `0001_base`, generada desde el schema anterior). `schema.sql` queda
solo como referencia y está prohibido usarlo para crear bases. Al arrancar, el backend
aplica lo pendiente en orden (una transacción por archivo, registro en `migraciones`) y
aborta si falla; el `down` es solo manual (`cargo run --bin migrar -- down N`). El seed
corre después de migrar solo con `POSTA_SEED=1` (dev local o base nueva).

## Alternativas

- Seguir con schema destructivo: inviable en cuanto haya datos que importen.
- `sqlx-migrate` o `refinery`: dependencias nuevas; el runner propio (sin dependencias,
  SQL embebido con `include_str!`) alcanza para el TFI y es código propio.

## Consecuencias

- Regla: nunca correr `schema.sql` contra ninguna base (borra todo); crear con migraciones.
- Cada cambio de estructura es una migración nueva numerada + entrada en
  `src/utils/migraciones.rs`; el `down` correspondiente es obligatorio.
- En prod con datos: el `down` solo se corre con respaldo y aprobación.
