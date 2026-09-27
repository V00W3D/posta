// TYPE: Functional
// ROLE: Endpoint DELETE /postas/:id (archiva la posta propia, baja lógica).
// RESPONSIBILITY: Borrar devolviendo 204 sin cuerpo.
// MAIN OPERATION: borrarHandler archiva la posta propia (la ruta la pone routes.ts).

import type { Context } from "hono";
import { authUser } from "../../../utils/auth.ts";
import { borrarPosta } from "../services/borrar.ts";

// Archiva la posta propia (baja lógica); 204 sin cuerpo.
export async function borrarHandler(c: Context): Promise<Response> {
  const me = await authUser(c);
  await borrarPosta(me.userId, c.req.param("id") as string);
  return c.body(null, 204);
}
