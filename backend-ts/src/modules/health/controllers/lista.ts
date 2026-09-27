// TYPE: Functional
// ROLE: Sonda readiness GET /lista (chequea DB, no-store).
// RESPONSIBILITY: Exponer readiness delegando a services con Cache-Control: no-store.
// MAIN OPERATION: listaRoute monta GET /lista (200 o 503 según la DB).

import { Hono } from "hono";
import { estadoReadiness } from "../services/salud.ts";

export function listaRoute(): Hono {
  const app = new Hono();
  app.get("/lista", async (c) => {
    c.header("Cache-Control", "no-store");
    const { status, cuerpo } = await estadoReadiness();
    return c.json(cuerpo, status as 200);
  });
  return app;
}
