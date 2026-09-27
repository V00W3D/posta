// TYPE: Functional
// ROLE: Endpoint POST /postas/:id/mensajes (publica en el chat).
// RESPONSIBILITY: Crear mensaje (201 {mensaje,detecciones}) con sesión.
// MAIN OPERATION: mensajesCrearHandler publica en el chat (la ruta la pone routes.ts).

import type { Context } from "hono";
import { authUser } from "../../../utils/auth.ts";
import { CrearMensajeInput } from "../contracts/mensajes.ts";
import { parseBody } from "../../../utils/valibot.ts";
import { crearMensaje } from "../services/mensajes.ts";

export async function mensajesCrearHandler(c: Context): Promise<Response> {
  const me = await authUser(c);
  const input = await parseBody(CrearMensajeInput, c);
  const { mensaje, detecciones } = await crearMensaje(me.userId, c.req.param("id") as string, input.cuerpo);
  return c.json({ mensaje, detecciones }, 201);
}
