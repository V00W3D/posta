// TYPE: Functional
// ROLE: Endpoint PATCH /postas/:id/reservar (reserva claim ajena 24h).
// RESPONSIBILITY: Reservar (autor/resuelta/no-claim 400, ocupada 409).
// MAIN OPERATION: reservarRoute monta PATCH /postas/:id/reservar (200).

import { Hono } from "hono";
import { authUser } from "../../../utils/auth.ts";
import { reservarPosta } from "../services/reservar.ts";

export function reservarRoute(): Hono {
  const app = new Hono();
  // Reserva una posta claim ajena (24h); autor/resuelta/no-claim es 400, ocupada es 409.
  app.patch("/postas/:id/reservar", async (c) => {
    const me = await authUser(c);
    return c.json(await reservarPosta(me.userId, c.req.param("id")), 200);
  });
  return app;
}
