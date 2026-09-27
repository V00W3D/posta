// TYPE: Functional
// ROLE: Endpoint DELETE /borradores/:id (descarta el borrador pendiente).
// RESPONSIBILITY: Descartar devolviendo 200 {borrador_id, estado}.
// MAIN OPERATION: descartarHandler descarta el borrador (la ruta la pone routes.ts).

import type { Context } from "hono";
import { usuarioDe } from "../../auth/guard.ts";
import { descartarBorrador } from "../services/borradores.ts";

// Descarta el borrador pendiente; 200 {borrador_id, estado}.
export async function descartarHandler(c: Context): Promise<Response> {
  const me = usuarioDe(c);
  return c.json(await descartarBorrador(me.userId, c.req.param("id") as string), 200);
}
