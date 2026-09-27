// TYPE: Functional
// ROLE: Endpoint GET /zonas (catálogo público).
// RESPONSIBILITY: Listar zonas en 200.
// MAIN OPERATION: zonasHandler lista zonas (la ruta la pone routes.ts).

import type { Context } from "hono";
import { listarZonas } from "../services/zona.ts";

export async function zonasHandler(c: Context): Promise<Response> {
  return c.json(await listarZonas(), 200);
}
