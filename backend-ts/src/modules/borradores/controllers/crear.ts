// TYPE: Functional
// ROLE: Endpoint POST /borradores (abre borrador con el primer texto).
// RESPONSIBILITY: Abrir borrador (201 + Location) con sesión exigida.
// MAIN OPERATION: crearRoute monta POST /borradores (201 + Location).

import { Hono } from "hono";
import { authUser } from "../../../utils/auth.ts";
import { parseBody } from "../../auth/contracts/contracts.ts";
import { BorradorTurnoInput } from "../contracts/borradores.ts";
import { abrirBorrador } from "../services/borradores.ts";

export function crearRoute(): Hono {
  const app = new Hono();
  // Abre un borrador con el primer texto; 201 + Location.
  app.post("/borradores", async (c) => {
    const me = await authUser(c);
    const input = await parseBody(BorradorTurnoInput, c);
    const { id, cuerpo } = await abrirBorrador(me.userId, input.texto);
    c.header("Location", `/borradores/${id}`);
    return c.json(cuerpo, 201);
  });
  return app;
}
