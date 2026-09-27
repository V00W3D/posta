// TYPE: Functional
// ROLE: Endpoint PATCH /postas/:id/posicion (mueve el papelito propio).
// RESPONSIBILITY: Mover con ajena en 403 (se ve la fila, se niega la acción).
// MAIN OPERATION: posicionHandler mueve el papelito propio (la ruta la pone routes.ts).

import type { Context } from "hono";
import { authUser } from "../../../utils/auth.ts";
import { PosicionInput } from "../contracts/posicion.ts";
import { parseBody } from "../../../utils/valibot.ts";
import { moverPosta } from "../services/posicion.ts";

// Mueve el papelito propio; ajena es 403 (se ve la fila, se niega la acción).
export async function posicionHandler(c: Context): Promise<Response> {
  const me = await authUser(c);
  const input = await parseBody(PosicionInput, c);
  return c.json(await moverPosta(me.userId, c.req.param("id") as string, input.x, input.y), 200);
}
