// TYPE: Functional
// ROLE: Endpoint PATCH /postas/:id/posicion (mueve el papelito propio).
// RESPONSIBILITY: Mover con ajena en 403 (se ve la fila, se niega la acción).
// MAIN OPERATION: posicionHandler mueve el papelito propio (la ruta la pone routes.ts).

import type { Context } from "hono";
import * as v from "valibot";
import { usuarioDe } from "../../auth/guard.ts";
import { PosicionInput } from "../contracts/posicion.ts";
import { moverPosta } from "../services/posicion.ts";

// Mueve el papelito propio; ajena es 403 (se ve la fila, se niega la acción).
export async function posicionHandler(c: Context): Promise<Response> {
  const me = usuarioDe(c);
  const input = c.req.valid("json" as never) as v.InferOutput<typeof PosicionInput>;
  return c.json(await moverPosta(me.userId, c.req.param("id") as string, input.x, input.y), 200);
}
