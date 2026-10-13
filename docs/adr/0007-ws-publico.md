# ADR 0007 — /tablero/vivo público solo-lectura

> **Estado: VIGENTE.** El canal es `GET /eventos` (`backend/src/api/modules/events/socket.ts`, cliente `frontend/src/lib/events.ts`). El hub `broadcast` sigue en memoria: ver R1.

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

## Ciclo de vida efectivo (R4) y observabilidad (R26)

- `connect` (handshake) → saludo unicast `presencia` (≈ `ready`: el cliente
  ya puede pintar el conteo) → eventos `movida|creada|resuelta|borrada`
  + `presencia` throttled 1/s → `close`/timeout. Los mensajes del cliente se
  ignoran (solo ping/pong/close); el ping lo manda el server cada 5s.
- `connection_id` (8 hex del uuid, solo logs vía `tracing`, nunca al
  cliente): `ws conectado` al aceptar, `ws desconectado` con `motivo`
  (`close_cliente|conexion_cortada|timeout_pong|marco_grande|ping_fallido|
  envio_fallido|hub_cerrado`) y `ws rechazado` con `motivo=cupo_lleno`.
- Métrica única: `limites::ws_activos()` (cupo global 500 / 50 por IP, ADR
  0009). La presencia `n` sale de ese contador; el `receiver_count` del hub
  no se usa como fuente (diverge si el handshake falla o el spawn se
  retrasa).
- Cierre sin códigos propios (desvío R16 justificado): canal anónimo de solo
  lectura; el close va con `None` y el motivo queda en el log. El cliente
  distingue reconectar-recargar (siempre full resync vía HTTP) sin códigos.
- Multi-instancia (límite R20 explícito): hub `broadcast` en memoria por
  proceso; dos réplicas no comparten eventos ni presencia. Con más de una
  réplica detrás de un balanceador, cada cliente ve solo su instancia.
- Inactividad válida vs muerta (R27): pestaña en background sin pong pero con
  TCP vivo se queda (el pong del navegador llega igual); solo se poda por
  falta de pong >10s. No hay timeout de inactividad de negocio: el canal es
  push puro y el silencio es normal.
