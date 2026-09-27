// TYPE: Functional
// ROLE: Endpoint POST /borradores/:id/turno (suma un turno).
// RESPONSIBILITY: Sumar turno devolviendo la previa actualizada en 200.
// MAIN OPERATION: turnoHandler suma el turno (la ruta la pone routes.ts).

import type { Context } from "hono";
import * as v from "valibot";
import { usuarioDe } from "../../auth/guard.ts";
import { BorradorTurnoInput } from "../contracts/borradores.ts";
import { sumarTurno } from "../services/borradores.ts";

// Suma un turno; 200 con previa actualizada.
export async function turnoHandler(c: Context): Promise<Response> {
  const me = usuarioDe(c);
  const input = c.req.valid("json" as never) as v.InferOutput<typeof BorradorTurnoInput>;
  return c.json(await sumarTurno(me.userId, c.req.param("id") as string, input.texto), 200);
}
