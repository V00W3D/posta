// TYPE: Functional
// ROLE: Endpoint PATCH /postas/:id/posicion (mueve el papelito propio).
// RESPONSIBILITY: Mover con ajena en 403 (se ve la fila, se niega la acción).
// MAIN OPERATION: posicionRoute monta PATCH /postas/:id/posicion (200).

import { Hono } from "hono";
import { authUser } from "../../../utils/auth.ts";
import { PosicionInput } from "../contracts/postas.ts";
import { parseBody } from "../../auth/contracts/contracts.ts";
import { moverPosta } from "../services/postas.ts";

export function posicionRoute(): Hono {
  const app = new Hono();
  // Mueve el papelito propio; ajena es 403 (se ve la fila, se niega la acción).
  app.patch("/postas/:id/posicion", async (c) => {
    const me = await authUser(c);
    const input = await parseBody(PosicionInput, c);
    return c.json(await moverPosta(me.userId, c.req.param("id"), input.x, input.y), 200);
  });
  return app;
}
