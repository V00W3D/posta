---
name: verificar-visual
description: Use when verifying posta UI changes without test suites. Triggers include checking a screen renders, confirming a visual fix, sweeping areas after a change, or validating authenticated flows. Runs the sweep script and reads captures.
metadata:
  cubre: 'scripts/barrido.sh@8630e707'
---

# Verificar visual (posta, sin suites)

No hay suites de tests: la verificación es browser-agent con capturas vistas.

## Cuándo NO usarla

- Cambios solo-backend sin superficie visual (usa checks/lint/typecheck).
- Docs o prosa (relectura + check-prose).

## Flujo

1. Corre el barrido (login + hidratación honesta + capturas):
   ```sh
   sh scripts/barrido.sh [ruta...]
   ```
   Rutas: `feed postas/nueva mensajes grupos admin ajustes guardados notificaciones user/admin`.
2. Lee CADA captura con la herramienta read. No declares nada sin verla.
3. Compara contra la card (trazabilidad HU→CU→CA) o el pedido.
4. Si algo falla: vuelve al código, nunca reintentes a ciegas.

## Reglas del barrido

- `estado: auth` = sesión hidratada; `datos` = contenido sin sesión; `nada` = captura inválida, repetir.
- Servidores: frontend `:1420` + backend `:8081` + PG arriba (el script no los levanta).
- Credenciales demo por env (`ADMIN_USER`, `ADMIN_PASS`).
