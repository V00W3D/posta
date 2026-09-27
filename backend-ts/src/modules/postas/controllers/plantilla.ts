// TYPE: Functional
// ROLE: Endpoint GET /plantillas/:categoria (catálogo público).
// RESPONSIBILITY: Devolver la plantilla de la categoría en 200.
// MAIN OPERATION: plantillaRoute monta GET /plantillas/:categoria (200).

import { Hono } from "hono";
import { verPlantilla } from "../services/plantilla.ts";

export function plantillaRoute(): Hono {
  const app = new Hono();
  app.get("/plantillas/:categoria", async (c) => {
    return c.json(await verPlantilla(c.req.param("categoria")), 200);
  });
  return app;
}
