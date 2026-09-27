// TYPE: Functional
// ROLE: Sonda liveness HEAD / (sin cuerpo, no-store).
// RESPONSIBILITY: Responder HEAD / con 200 vacío y Cache-Control: no-store.
// MAIN OPERATION: raizHeadHandler responde HEAD vacío (la ruta la pone routes.ts).

import type { Context } from "hono";

export function raizHeadHandler(c: Context): Response {
  c.header("Cache-Control", "no-store");
  return c.body(null, 200);
}
