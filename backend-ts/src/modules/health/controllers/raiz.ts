// TYPE: Functional
// ROLE: Sonda liveness GET / (objeto plano, no-store).
// RESPONSIBILITY: Exponer liveness delegando a services con Cache-Control: no-store.
// MAIN OPERATION: raizHandler responde liveness (la ruta la pone routes.ts).

import type { Context } from "hono";
import { estadoLiveness } from "../services/salud.ts";

export function raizHandler(c: Context): Response {
  c.header("Cache-Control", "no-store");
  const { status, cuerpo } = estadoLiveness();
  return c.json(cuerpo, status as 200);
}
