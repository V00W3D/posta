// TYPE: Functional
// ROLE: Endpoint GET /categorias (catálogo público).
// RESPONSIBILITY: Listar categorías en 200.
// MAIN OPERATION: categoriasRoute monta GET /categorias (200).

import { Hono } from "hono";
import { listarCategorias } from "../services/postas.ts";

export function categoriasRoute(): Hono {
  const app = new Hono();
  app.get("/categorias", async (c) => {
    return c.json(await listarCategorias(), 200);
  });
  return app;
}
