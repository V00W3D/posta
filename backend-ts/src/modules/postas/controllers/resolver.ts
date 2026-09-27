// TYPE: Functional
// ROLE: Endpoint PATCH /postas/:id/resolver (marca la posta propia resuelta).
// RESPONSIBILITY: Resolver con expirada cerrada sola en 400.
// MAIN OPERATION: resolverRoute monta PATCH /postas/:id/resolver (200).

import { Hono } from "hono";
import { authUser } from "../../../utils/auth.ts";
import { resolverPosta } from "../services/resolver.ts";

export function resolverRoute(): Hono {
  const app = new Hono();
  // Marca la posta propia como resuelta (expira se cierra sola: 400).
  app.patch("/postas/:id/resolver", async (c) => {
    const me = await authUser(c);
    return c.json(await resolverPosta(me.userId, c.req.param("id")), 200);
  });
  return app;
}
