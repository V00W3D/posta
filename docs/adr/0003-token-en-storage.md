# ADR 0003 — Bearer en storage del navegador

## Contexto

El cliente manda `Authorization: Bearer <token>` (`crypto.rs`, `session.svelte.ts`) guardado en
`localStorage`/`sessionStorage` del navegador. No hay cookie httpOnly.

## Decisión

Token en storage web, enviado como Bearer. No se usan cookies httpOnly.

## Alternativas

- Cookie httpOnly + CSRF: blinda contra XSS pero exige tokens anti-CSRF y cambios de CORS.
- Diferido al dueño: CSRF hoy es n/a (no hay cookies que el navegador mande solas).

## Consecuencias

- Riesgo aceptado: un XSS con exfiltración lee el token; se mitiga con CSP y sin `innerHTML` crudo.
- Cambiar implicaría: set-cookie, SameSite, endpoint CSRF y ajuste del cliente.
