// TYPE: Functional
// ROLE: Rutas de salud: liveness GET / + HEAD / y readiness GET /lista.
// RESPONSIBILITY: Exponer las sondas con Cache-Control: no-store delegando a services.
// MAIN OPERATION: healthRoutes monta las tres sondas finas.

import { Hono } from "hono";
import { estadoLiveness, estadoReadiness } from "../services/salud.ts";

export function healthRoutes(): Hono {
  const app = new Hono();

  app.get("/", (c) => {
    c.header("Cache-Control", "no-store");
    const { status, cuerpo } = estadoLiveness();
    return c.json(cuerpo, status as 200);
  });

  app.on("HEAD", ["/"], (c) => {
    c.header("Cache-Control", "no-store");
    return c.body(null, 200);
  });

  app.get("/lista", async (c) => {
    c.header("Cache-Control", "no-store");
    const { status, cuerpo } = await estadoReadiness();
    return c.json(cuerpo, status as 200);
  });

  return app;
}
