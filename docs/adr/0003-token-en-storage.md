# ADR 0003 — Access en storage + refresh en cookie httpOnly

> **Estado: VIGENTE.**

## Contexto

El access sigue en storage del navegador como Bearer; el refresh viaja en
cookie httpOnly `posta_rt` (el navegador la manda sola: ahí sí hay CSRF).

## Decisión

Modelo mixto: access en storage (Bearer) + refresh en cookie httpOnly con
`SameSite=Lax` y chequeo de `Origin` contra la allowlist de CORS. CSRF token
dedicado NO: SameSite=Lax + Origin alcanza; documentado acá a propósito.

## Alternativas

- Todo en cookies httpOnly: exigiría CSRF tokens y reescribir el cliente.
- Token en storage sin refresh: ventana de 30 días ante robo; descartado.

## Consecuencias

- Un XSS con exfiltración lee el access (15 min de ventana); el refresh no
sale por JS. Se mitiga con CSP y sin `innerHTML` crudo.
