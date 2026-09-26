# ADR 0005 — schema.sql destructivo sin migraciones

## Contexto

`backend/sql/schema.sql` hace `DROP ... CASCADE` y recrea todo; `seed.sql` es idempotente
(`ON CONFLICT DO NOTHING`) sin DDL (`backend/AGENTS.md`).

## Decisión

Sin migraciones: la estructura se edita en `schema.sql` y se recrea la base con aprobación.

## Alternativas

- Migraciones versionadas: necesarias en prod con datos, pero sobran para el ciclo dev del TFI.

## Consecuencias

- Regla: nunca correr `schema.sql` contra una base con datos que importen (borra todo).
- En prod implicaría: adoptar migraciones (p. ej. `sqlx-migrate` o `refinery`) antes del primer despliegue real.
