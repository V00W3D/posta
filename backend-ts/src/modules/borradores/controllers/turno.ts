// TYPE: Functional
// ROLE: Endpoint POST /borradores/:id/turno (suma un turno).
// RESPONSIBILITY: Sumar turno devolviendo la previa actualizada en 200.
// MAIN OPERATION: turnoRoute monta POST /borradores/:id/turno (200).

import { Hono } from "hono";
import { authUser } from "../../../utils/auth.ts";
import { parseBody } from "../../auth/contracts/contracts.ts";
import { BorradorTurnoInput } from "../contracts/borradores.ts";
import { sumarTurno } from "../services/borradores.ts";

export function turnoRoute(): Hono {
  const app = new Hono();
  // Suma un turno; 200 con previa actualizada.
  app.post("/borradores/:id/turno", async (c) => {
    const me = await authUser(c);
    const input = await parseBody(BorradorTurnoInput, c);
    return c.json(await sumarTurno(me.userId, c.req.param("id"), input.texto), 200);
  });
  return app;
}
