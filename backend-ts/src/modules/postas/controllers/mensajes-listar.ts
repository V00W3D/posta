// TYPE: Functional
// ROLE: Endpoint GET /postas/:id/mensajes (chat, exige sesión).
// RESPONSIBILITY: Listar mensajes del chat en 200.
// MAIN OPERATION: mensajesListarRoute monta GET /postas/:id/mensajes (200).

import { Hono } from "hono";
import { authUser } from "../../../utils/auth.ts";
import { listarMensajes } from "../services/mensajes.ts";

export function mensajesListarRoute(): Hono {
  const app = new Hono();
  app.get("/postas/:id/mensajes", async (c) => {
    await authUser(c);
    return c.json(await listarMensajes(c.req.param("id")), 200);
  });
  return app;
}
