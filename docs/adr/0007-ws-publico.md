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

## Desvío justificado (2026-09-26): envelope + resync sin cursor

- Envelope `{v: 1, ts, seq}`: `seq` es secuencia monótona en memoria (dedup del
  cliente), aditivo — el parser ignora desconocidos, el frente viejo sigue bien.
  (Se usa `seq` y no `id` porque los eventos movida/creada/resuelta/borrada ya
  traen `id` de la posta; un `id` de envelope lo pisaría y rompería el contrato.)
- Sin auth (se mantiene): todo lo emitido ya es público; auth agregaría
  fricción sin privacidad extra.
- Sin cursor/replay: ante receptor atrasado (Lagged, cap 64) se manda
  `{tipo: resync}` y el cliente recarga vía HTTP en vez de reponer historia
  (el resync ES la recarga; el frente viejo lo ignora sin romperse).
- TOCTOU: `mover` y `guardar_estado` llevan la autoría en el mismo `UPDATE`
  (`AND author_id/autor_id`), además del chequeo previo del service; 0 filas
  mapea a los 404/403 de siempre sin cambiar códigos.
