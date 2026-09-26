# ADR 0002 — Sesiones opacas revocables de 30 días

## Contexto

`POST /login` abre sesión de 30 días (`services/login.rs`, `openapi.rs`); el token se guarda
con hash (`users.rs`: `sessions.token_hash`) y `POST /logout` la revoca. No hay access-corto/refresh.

## Decisión

Sesión opaca única de 30 días, revocable en base. No se implementa par access/refresh.

## Alternativas

- Access corto + refresh rotativo: menor ventana ante robo, pero más superficie (rotación, revocación doble).
- Diferida al dueño: el costo no se justifica para un TFI con un solo cliente web.

## Consecuencias

- Estado actual: robo de token = 30 días de uso hasta logout o expiración.
- Cambiar implicaría: tabla/flujo de refresh, rotación y revocación, más tests y docs.
