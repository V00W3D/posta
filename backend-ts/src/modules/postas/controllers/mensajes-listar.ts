// TYPE: Functional
// ROLE: Endpoint GET /postas/:id/mensajes (chat, exige sesión).
// RESPONSIBILITY: Listar mensajes del chat en 200.
// MAIN OPERATION: mensajesListarHandler lista el chat (la ruta la pone routes.ts).

import type { Context } from "hono";
import { listarMensajes } from "../services/mensajes.ts";

export async function mensajesListarHandler(c: Context): Promise<Response> {
  return c.json(await listarMensajes(c.req.param("id") as string), 200);
}
