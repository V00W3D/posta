// TYPE: Functional
// ROLE: Endpoint GET /zonas (catálogo público).
// RESPONSIBILITY: Listar zonas en 200.
// MAIN OPERATION: zonasRoute monta GET /zonas (200).

import { Hono } from "hono";
import { listarZonas } from "../services/postas.ts";

export function zonasRoute(): Hono {
  const app = new Hono();
  app.get("/zonas", async (c) => {
    return c.json(await listarZonas(), 200);
  });
  return app;
}
