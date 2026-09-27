// TYPE: Functional
// ROLE: Endpoint PATCH /postas/:id/resolver (marca la posta propia resuelta).
// RESPONSIBILITY: Resolver con expirada cerrada sola en 400.
// MAIN OPERATION: resolverHandler marca resuelta (la ruta la pone routes.ts).

import type { Context } from "hono";
import { authUser } from "../../../utils/auth.ts";
import { resolverPosta } from "../services/resolver.ts";

// Marca la posta propia como resuelta (expira se cierra sola: 400).
export async function resolverHandler(c: Context): Promise<Response> {
  const me = await authUser(c);
  return c.json(await resolverPosta(me.userId, c.req.param("id") as string), 200);
}
