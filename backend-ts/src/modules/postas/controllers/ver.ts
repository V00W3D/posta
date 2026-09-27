// TYPE: Functional
// ROLE: Endpoint GET /postas/:id (detalle público, 404 sin oráculo).
// RESPONSIBILITY: Devolver el detalle vigente aunque resuelta.
// MAIN OPERATION: verHandler devuelve el detalle (la ruta la pone routes.ts).

import type { Context } from "hono";
import { verPosta } from "../services/detalle.ts";

// Detalle público (vigente aunque resuelta); 404 sin oráculo.
export async function verHandler(c: Context): Promise<Response> {
  return c.json(await verPosta(c.req.param("id") as string), 200);
}
