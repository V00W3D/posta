// TYPE: Functional
// ROLE: Endpoint POST /postas/:id/mensajes (publica en el chat).
// RESPONSIBILITY: Crear mensaje (201 {mensaje,detecciones}) con sesión.
// MAIN OPERATION: mensajesCrearRoute monta POST /postas/:id/mensajes (201).

import { Hono } from "hono";
import { authUser } from "../../../utils/auth.ts";
import { CrearMensajeInput } from "../contracts/postas.ts";
import { parseBody } from "../../auth/contracts/contracts.ts";
import { crearMensaje } from "../services/postas.ts";

export function mensajesCrearRoute(): Hono {
  const app = new Hono();
  app.post("/postas/:id/mensajes", async (c) => {
    const me = await authUser(c);
    const input = await parseBody(CrearMensajeInput, c);
    const { mensaje, detecciones } = await crearMensaje(me.userId, c.req.param("id"), input.cuerpo);
    return c.json({ mensaje, detecciones }, 201);
  });
  return app;
}
