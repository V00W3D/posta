# ADR 0006 — Verbos en URL como comandos de dominio

> **Estado: VIGENTE.**

## Contexto

Rutas como `/resolver`, `/reservar`, `/posicion`, `/encuentro`, `/turno`, `/publicar`,
`/transcribir` y `/verificar/...` llevan verbo en la URL en vez de ser recursos CRUD puros.

## Decisión

Se modelan como comandos de dominio: transiciones o procesos (`resolver`, `reservar`,
`publicar`), subprocesos (`turno`, `encuentro`, `transcribir`, `verify`) o ajuste parcial (`posicion`).

## Alternativas

- CRUD puro (`PATCH /postas/{id}` con flags): esconde la intención y mezcla validaciones distintas.
- RPC total: se descartó; solo las acciones con semántica propia llevan verbo.

## Consecuencias

- Cada comando tiene contrato y validación propios; la spec OpenAPI los lista por separado.
- Costo: más rutas que un CRUD mínimo, pero cada una explica qué transición hace.
