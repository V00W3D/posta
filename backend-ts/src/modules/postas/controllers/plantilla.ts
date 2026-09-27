// TYPE: Functional
// ROLE: Endpoint GET /plantillas/:categoria (catálogo público).
// RESPONSIBILITY: Devolver la plantilla de la categoría en 200.
// MAIN OPERATION: plantillaHandler devuelve la plantilla (la ruta la pone routes.ts).

import type { Context } from "hono";
import { verPlantilla } from "../services/plantilla.ts";

export async function plantillaHandler(c: Context): Promise<Response> {
  return c.json(await verPlantilla(c.req.param("categoria") as string), 200);
}
