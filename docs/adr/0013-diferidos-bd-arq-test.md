# ADR 0013 — Diferidos de reglas BD/arq/test (auditoría 2026-09-26)

> **Estado: VIGENTE (diferidos pendientes).** Nota: era el segundo archivo numerado 0011; renumerado a 0013. `borradores::publicar` y `posta_borradores` refieren a la era Rust con borradores (FUND-07 los eliminó); el diferido análogo actual es envolver creación+efectos en transacción donde aplique.

## Contexto

Auditoría de cumplimiento de `reglas-bases-de-datos.md`,
`reglas-testing.md` y `reglas-arquitectura-codigo.md`. Dos violaciones
detectadas no se corrigen porque cambian contratos o exigen decisión del
dueño; se registran acá con motivo en vez de implementarse a medias.

## Decisión

1. `borradores::publicar` (insert en `postas` + update en
   `posta_borradores`) sigue sin transacción explícita: el marcado usa
   `UPDATE ... AND estado = 'pendiente'` (atómico por fila) e idempotencia
   por relectura, pero si el proceso muere entre el insert y el update queda
   una posta huérfana y el borrador pendiente (re-publicar duplicaría).
   Envolverlo en `db::tx` exige que `postas::services::crear::execute`
   acepte una conexión externa en vez de pedir del pool: cambia firmas de
   un caso de uso compartido. Diferido hasta que el dueño apruebe ese
   refactor.
2. `utils::config::get()` (OnceLock global) y el hub `broadcast` de
   `vivo.rs` siguen como estado global de proceso: es la excepción
   documentada al singleton (regla 17 de arquitectura: instancia única
   creada una vez arriba de todo; config se carga una vez al arrancar y
   el hub es el composition root del WS). Pasar config por parámetro a
   cada handler exige decisión del dueño por el volumen de firmas que toca.

## Alternativas

- Transacción ya: descartada sin aprobación por el cambio de firmas.
- Eliminar el global de config con DI total: descartada por costo/beneficio
  en un monolito de una sola instancia (mismo criterio que ADR-0004).

## Consecuencias

- Ventana conocida de posta huérfana ante caída entre insert y marcado.
- Config/hub no inyectables en tests: se testean con fakes en puertos,
  no con reemplazo del global.
