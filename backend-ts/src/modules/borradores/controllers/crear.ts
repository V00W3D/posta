// TYPE: Functional
// ROLE: Endpoint POST /borradores (abre borrador con el primer texto).
// RESPONSIBILITY: Abrir borrador (201 + Location) con sesión exigida.
// MAIN OPERATION: crearHandler abre el borrador (la ruta la pone routes.ts).

import type { Context } from "hono";
import { authUser } from "../../../utils/auth.ts";
import { parseBody } from "../../../utils/valibot.ts";
import { BorradorTurnoInput } from "../contracts/borradores.ts";
import { abrirBorrador } from "../services/borradores.ts";

// Abre un borrador con el primer texto; 201 + Location.
export async function crearHandler(c: Context): Promise<Response> {
  const me = await authUser(c);
  const input = await parseBody(BorradorTurnoInput, c);
  const { id, cuerpo } = await abrirBorrador(me.userId, input.texto);
  c.header("Location", `/borradores/${id}`);
  return c.json(cuerpo, 201);
}
