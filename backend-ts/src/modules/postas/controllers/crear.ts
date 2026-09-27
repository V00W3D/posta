// TYPE: Functional
// ROLE: Endpoint POST /postas (publica con autor = token e idempotencia).
// RESPONSIBILITY: Publicar con Idempotency-Key uuid v4 opcional que reusa el 201.
// MAIN OPERATION: crearHandler publica la posta (la ruta la pone routes.ts).

import type { Context } from "hono";
import * as v from "valibot";
import { usuarioDe } from "../../auth/guard.ts";
import { CrearPostaInput } from "../contracts/crear.ts";
import { claveIdempotente, idemBuscar, idemGuardar } from "../services/idempotencia.ts";
import { publicarPosta } from "../services/crear.ts";

// Publica una posta (autor = token). Idempotency-Key uuid v4 opcional reusa el 201.
export async function crearHandler(c: Context): Promise<Response> {
  const me = usuarioDe(c);
  const key = claveIdempotente(c.req.header("Idempotency-Key"));
  if (key) {
    const previa = idemBuscar(me.userId, key);
    if (previa) {
      c.header("Location", previa.location);
      c.header("Content-Type", "application/json");
      return c.body(previa.cuerpo, 201);
    }
  }
  const raw = c.req.valid("json" as never) as v.InferOutput<typeof CrearPostaInput>;
  const { out, cuerpo, location } = await publicarPosta(me.userId, raw as Parameters<typeof publicarPosta>[1]);
  if (key) idemGuardar(me.userId, key, cuerpo, location);
  c.header("Location", location);
  return c.json(out, 201);
}
