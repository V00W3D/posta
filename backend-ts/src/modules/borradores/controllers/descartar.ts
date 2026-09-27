// TYPE: Functional
// ROLE: Endpoint DELETE /borradores/:id (descarta el borrador pendiente).
// RESPONSIBILITY: Descartar devolviendo 200 {borrador_id, estado}.
// MAIN OPERATION: descartarRoute monta DELETE /borradores/:id (200).

import { Hono } from "hono";
import { authUser } from "../../../utils/auth.ts";
import { descartarBorrador } from "../services/borradores.ts";

export function descartarRoute(): Hono {
  const app = new Hono();
  // Descarta el borrador pendiente; 200 {borrador_id, estado}.
  app.delete("/borradores/:id", async (c) => {
    const me = await authUser(c);
    return c.json(await descartarBorrador(me.userId, c.req.param("id")), 200);
  });
  return app;
}
