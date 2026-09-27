// TYPE: Functional
// ROLE: Endpoint GET /postas/:id (detalle público, 404 sin oráculo).
// RESPONSIBILITY: Devolver el detalle vigente aunque resuelta.
// MAIN OPERATION: verRoute monta GET /postas/:id (200).

import { Hono } from "hono";
import { verPosta } from "../services/detalle.ts";

export function verRoute(): Hono {
  const app = new Hono();
  // Detalle público (vigente aunque resuelta); 404 sin oráculo.
  app.get("/postas/:id", async (c) => {
    return c.json(await verPosta(c.req.param("id")), 200);
  });
  return app;
}
