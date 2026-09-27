// TYPE: Functional
// ROLE: Composición de sondas de salud: monta los 3 sub-routers sin lógica propia.
// RESPONSIBILITY: Componer GET / + HEAD / + GET /lista en healthRoutes.
// MAIN OPERATION: healthRoutes monta las tres sondas finas.

import { Hono } from "hono";
import { raizRoute } from "./raiz.ts";
import { raizHeadRoute } from "./raiz-head.ts";
import { listaRoute } from "./lista.ts";

export function healthRoutes(): Hono {
  const app = new Hono();
  app.route("/", raizRoute());
  app.route("/", raizHeadRoute());
  app.route("/", listaRoute());
  return app;
}
