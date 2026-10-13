# ADR 0004 — Rate limit en memoria por instancia

> **Estado: VIGENTE (con límite conocido).** Contadores en memoria por proceso: el reinicio los borra y cada réplica cuenta aparte. El rework R1 (cola `jobs` + NOTIFY) lo va a superseder.

## Contexto

`login.rs`, `verify.rs` y `recovery.rs` llevan contadores en `static Mutex<Option<HashMap<_, (u32, Instant)>>>`
por clave (usuario/email normalizado). Sin IP ni Redis.

## Decisión

Contadores en memoria por instancia de proceso. Sin Redis ni registro por IP.

## Alternativas

- Redis compartido: sobrevive reinicios y cubre réplicas, pero suma dependencia y operación.
- Por IP: castiga NATs compartidos y se evade con rotación igual.

## Consecuencias

- Límite conocido: reiniciar el proceso borra contadores; con réplicas cada una cuenta aparte.
- Alcanza hoy: una sola instancia TFI; frena fuerza bruta casual, no ataque distribuido.
