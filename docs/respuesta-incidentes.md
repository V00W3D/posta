# Respuesta a incidentes — Posta

Runbook conciso. Sin infra inventada: una instancia de API (actix-web) +
Postgres, logs a stdout, sin operador ni alertas (ver ADR 0011).

## 1. Detectar

- Los logs de producción son JSON a stdout, una línea `request completado`
  por request con método/ruta/estado/latencia + `request_id` del span.
- El `request_id` viaja en el header de respuesta `x-request-id`
  (`backend/src/utils/request_id.rs`): pedirlo al reporte y filtrar logs por
  `request_id="<valor>"`.
- Señales: suba de 5xx o latencia en esas líneas, `auth.login_fail`
  repetidos desde un mismo origen, 429 con `Retry-After`, `GET /` que
  devuelve 503 (liveness caído).
- Nivel vía `RUST_LOG` sin redeploy; PII ya sale enmascarada
  (email/teléfono/códigos/tokens solo hash corto): no desemascarar en el
  runbook.

## 2. Contener

- Sesiones: `POST /logout` revoca la sesión del portador. Ante robo o reuso
  de refresh, revocar la familia completa en DB:
  `UPDATE refresh_tokens SET revocado_at = now() WHERE familia = $1 AND revocado_at IS NULL;`
  (la rotación con detección de reuso revoca la familia ante replay).
- Credenciales: si se expuso `DATABASE_URL`, rotarla en el entorno y
  reiniciar la API (`BIND_ADDR` default `127.0.0.1:8080`; variable
  `DATABASE_URL` obligatoria según `backend/.env.example`).
- Servicio: bajar la API deteniendo el proceso (`cargo run` / binario) o
  cerrando el puerto; no hay segunda instancia ni balanceador que drenar.

## 3. Preservar evidencia

- Copiar los logs JSON del período (stdout del servicio) antes de rotarlos.
- Volcar filas implicadas: `sessions` / `refresh_tokens` (familia,
  `revocado_at`) y `users` afectados. No guardar secretos en claro: los
  tokens se almacenan con hash (`utils/crypto.rs`).
- Anotar `request_id`, ruta, hora y commit desplegado.

## 4. Notificar

- Avisar al dueño con: qué pasó, alcance (usuarios/familias afectadas),
  contención aplicada y `request_id` testigo.
- Sin SMTP/SMS real (códigos de verificación van al log): no usar esos
  canales para notificar el incidente.

## 5. Causa raíz

- Reproducir con el `request_id` en logs, ubicar el `AppError` en
  `backend/src/utils/error.rs` (el detalle de `Unavailable` se loguea
  completo, al cliente va genérico).
- Corregir en código, cubrir con test (`cargo test`) y registrar la
  decisión en `docs/adr/` si cambia contrato u observabilidad.
