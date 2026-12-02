# ADR 0002 — Access corto (15 min) + refresh rotativo (30d)

> **Estado: VIGENTE.**

## Contexto

`POST /ingresar` abría sesión opaca de 30 días. Lo diferido se implementó:
tabla `refresh_tokens` (migración `0002_sesiones`), access de 15 min
(`Sessions::MINUTOS`), `POST /auth/refresh` con rotación por familia.

## Decisión

Access Bearer de 15 min + refresh en cookie `posta_rt`
(`HttpOnly; SameSite=Lax; Path=/; Max-Age=30d`; `Secure` solo con
`COOKIE_SECURE=1`). Rotación: marca `usado_at` y emite par nuevo en la misma
familia. Reuso de cookie ya usada = revoca TODA la familia + 401 (detección
de robo). `POST /logout` revoca access + familia y limpia la cookie.

## Alternativas

- Seguir con 30 días: ventana de robo muy larga; descartado por el dueño.
- CSRF token dedicado: NO; SameSite=Lax + `Origin` de la allowlist CORS
alcanza (`POST /auth/refresh` y `POST /logout` exigen `Origin` permitido,
otro origen es 403).

## Consecuencias

- Robo de access = 15 min de uso; robo de refresh se detecta al primer reuso.
- Las sesiones viejas de 30d expiran solas (sin migración de datos).
