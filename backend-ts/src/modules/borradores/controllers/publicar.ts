// TYPE: Functional
// ROLE: Endpoint POST /borradores/:id/publicar (publica, idempotente).
// RESPONSIBILITY: Publicar el borrador (republicar devuelve la misma posta, 201 + Location).
// MAIN OPERATION: publicarRoute monta POST /borradores/:id/publicar (201 + Location).

import { Hono } from "hono";
import { authUser } from "../../../utils/auth.ts";
import { publicarBorrador } from "../services/borradores.ts";

export function publicarRoute(): Hono {
  const app = new Hono();
  // Publica el borrador completo; idempotente (republicar devuelve la misma posta); 201 + Location.
  app.post("/borradores/:id/publicar", async (c) => {
    const me = await authUser(c);
    const { posta, location } = await publicarBorrador(me.userId, c.req.param("id"));
    c.header("Location", location);
    return c.json(posta, 201);
  });
  return app;
}
