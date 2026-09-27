// TYPE: Functional
// ROLE: Endpoint GET /categorias (catálogo público).
// RESPONSIBILITY: Listar categorías en 200.
// MAIN OPERATION: categoriasHandler lista categorías (la ruta la pone routes.ts).

import type { Context } from "hono";
import { listarCategorias } from "../services/categorias.ts";

export async function categoriasHandler(c: Context): Promise<Response> {
  return c.json(await listarCategorias(), 200);
}
