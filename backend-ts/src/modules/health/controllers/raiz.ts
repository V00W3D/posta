// TYPE: Functional
// ROLE: Sonda liveness GET / (objeto plano, no-store).
// RESPONSIBILITY: Exponer liveness delegando a services con Cache-Control: no-store.
// MAIN OPERATION: raizRoute monta GET / (200).

import { Hono } from "hono";
import { estadoLiveness } from "../services/salud.ts";

export function raizRoute(): Hono {
  const app = new Hono();
  app.get("/", (c) => {
    c.header("Cache-Control", "no-store");
    const { status, cuerpo } = estadoLiveness();
    return c.json(cuerpo, status as 200);
  });
  return app;
}
