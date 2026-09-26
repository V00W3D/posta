# ADR 0007 — /tablero/vivo público solo-lectura

## Contexto

`GET /tablero/vivo` es websocket solo-lectura (eventos movida/creada/resuelta/borrada) sin auth;
el tablero muestra postas que ya son públicas (`controllers/vivo.rs`, `vivo.ts`).

## Decisión

Canal público, solo-lectura, sin autenticación; presencia sin identidad (sin quién mira).

## Alternativas

- Auth obligatoria: agregaría fricción al tablón público sin dar más privacidad.
- Presencia con identidad: implicaría sesiones en el WS y dato personal innecesario.

## Consecuencias

- Seguro porque todo lo emitido ya es público; el WS nunca expone borradores ni datos de usuarios.
- Límite: no hay control de audiencia ni rate en el WS; si se abusa, se agrega sin romper el contrato.
