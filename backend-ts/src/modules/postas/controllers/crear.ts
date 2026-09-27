// TYPE: Functional
// ROLE: Endpoint POST /postas (publica con autor = token e idempotencia).
// RESPONSIBILITY: Publicar con Idempotency-Key uuid v4 opcional que reusa el 201.
// MAIN OPERATION: crearRoute monta POST /postas (201 + Location).

import { Hono } from "hono";
import { authUser } from "../../../utils/auth.ts";
import { CrearPostaInput } from "../contracts/postas.ts";
import { parseBody } from "../../auth/contracts/contracts.ts";
import { claveIdempotente, idemBuscar, idemGuardar } from "../services/dominio.ts";
import { publicarPosta } from "../services/postas.ts";

export function crearRoute(): Hono {
  const app = new Hono();
  // Publica una posta (autor = token). Idempotency-Key uuid v4 opcional reusa el 201.
  app.post("/postas", async (c) => {
    const me = await authUser(c);
    const key = claveIdempotente(c.req.header("Idempotency-Key"));
    if (key) {
      const previa = idemBuscar(me.userId, key);
      if (previa) {
        c.header("Location", previa.location);
        c.header("Content-Type", "application/json");
        return c.body(previa.cuerpo, 201);
      }
    }
    const raw = await parseBody(CrearPostaInput, c);
    const { out, cuerpo, location } = await publicarPosta(me.userId, raw as Parameters<typeof publicarPosta>[1]);
    if (key) idemGuardar(me.userId, key, cuerpo, location);
    c.header("Location", location);
    return c.json(out, 201);
  });
  return app;
}
