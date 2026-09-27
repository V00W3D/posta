// TYPE: Functional
// ROLE: Sonda liveness HEAD / (sin cuerpo, no-store).
// RESPONSIBILITY: Responder HEAD / con 200 vacío y Cache-Control: no-store.
// MAIN OPERATION: raizHeadRoute monta HEAD / (200 sin cuerpo).

import { Hono } from "hono";

export function raizHeadRoute(): Hono {
  const app = new Hono();
  app.on("HEAD", ["/"], (c) => {
    c.header("Cache-Control", "no-store");
    return c.body(null, 200);
  });
  return app;
}
