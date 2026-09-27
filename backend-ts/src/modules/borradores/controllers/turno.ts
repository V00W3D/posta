// TYPE: Functional
// ROLE: Endpoint POST /borradores/:id/turno (suma un turno).
// RESPONSIBILITY: Sumar turno devolviendo la previa actualizada en 200.
// MAIN OPERATION: turnoHandler suma el turno (la ruta la pone routes.ts).

import type { Context } from "hono";
import { authUser } from "../../../utils/auth.ts";
import { parseBody } from "../../../utils/valibot.ts";
import { BorradorTurnoInput } from "../contracts/borradores.ts";
import { sumarTurno } from "../services/borradores.ts";

// Suma un turno; 200 con previa actualizada.
export async function turnoHandler(c: Context): Promise<Response> {
  const me = await authUser(c);
  const input = await parseBody(BorradorTurnoInput, c);
  return c.json(await sumarTurno(me.userId, c.req.param("id") as string, input.texto), 200);
}
