// TYPE: Functional
// ROLE: Endpoint POST /borradores/:id/publicar (publica, idempotente).
// RESPONSIBILITY: Publicar el borrador (republicar devuelve la misma posta, 201 + Location).
// MAIN OPERATION: publicarHandler publica el borrador (la ruta la pone routes.ts).

import type { Context } from "hono";
import { authUser } from "../../../utils/auth.ts";
import { publicarBorrador } from "../services/borradores.ts";

// Publica el borrador completo; idempotente (republicar devuelve la misma posta); 201 + Location.
export async function publicarHandler(c: Context): Promise<Response> {
  const me = await authUser(c);
  const { posta, location } = await publicarBorrador(me.userId, c.req.param("id") as string);
  c.header("Location", location);
  return c.json(posta, 201);
}
