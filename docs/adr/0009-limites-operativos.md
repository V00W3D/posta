# ADR 0009 — Límites operativos: timeouts, tope WS, logs y backups

> **Estado: VIGENTE.**

## Contexto

Sin timeout por request, un handler colgado ocupa un worker para siempre.
Sin tope de WS, el hub en memoria (`broadcast` cap 64) acepta suscriptores
sin fin. Ni logs ni backups tenían política declarada.

## Decisión

- Timeouts por request (middleware `utils::limites::Timeouts`): 30s general,
  120s en `/voz/*` (transcripción Whisper tiny local). Al vencer: 503 con el
  envelope `{error:{code,message}}` conocido, sin código nuevo.
- Tope WS (`utils::limites`): 500 global + 50 por IP (contadores atómicos en
  memoria, sin dependencias). Al superar: se rechaza el handshake nuevo con
  503; los conectados siguen. El slot se libera al cerrar.
- Logs: solo stdout vía `tracing` (los guarda el host donde corre el proceso);
  hoy sin rotación configurada en el repo.
- Backups: hoy sin backups automáticos en el repo; se recomienda `pg_dump`
  periódico externo al host de la base antes de cualquier cambio de esquema.

## Alternativas

- Timeout en el proxy/reverso: depende del despliegue, no del código.
- Redis/cuotas distribuidas para WS: sobran para una sola instancia TFI.

## Consecuencias

- Un request lento real (>30s, o >120s en voz) se corta con 503 aunque esté
  sano; los endpoints normales (ms) no lo notan.
- Reiniciar el proceso borra los contadores WS (igual que el rate limit, ADR-0004).
- Logs y backups siguen siendo responsabilidad del operador hasta automatizarlos.
