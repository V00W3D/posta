// TYPE: Functional
// ROLE: Endpoint DELETE /postas/:id (archiva la posta propia, baja lógica).
// RESPONSIBILITY: Borrar devolviendo 204 sin cuerpo.
// MAIN OPERATION: borrarRoute monta DELETE /postas/:id (204).

import { Hono } from "hono";
import { authUser } from "../../../utils/auth.ts";
import { borrarPosta } from "../services/borrar.ts";

export function borrarRoute(): Hono {
  const app = new Hono();
  // Archiva la posta propia (baja lógica); 204 sin cuerpo.
  app.delete("/postas/:id", async (c) => {
    const me = await authUser(c);
    await borrarPosta(me.userId, c.req.param("id"));
    return c.body(null, 204);
  });
  return app;
}
