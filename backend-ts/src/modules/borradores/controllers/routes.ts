// TYPE: Functional
// ROLE: Composición de endpoints de borradores: monta los 4 sub-routers sin lógica propia.
// RESPONSIBILITY: Componer crear/turno/publicar/descartar en borradoresRoutes.
// MAIN OPERATION: borradoresRoutes monta crear/turno/publicar/descartar con Location e idempotencia de publicar.

import { Hono } from "hono";
import { crearRoute } from "./crear.ts";
import { turnoRoute } from "./turno.ts";
import { publicarRoute } from "./publicar.ts";
import { descartarRoute } from "./descartar.ts";

export function borradoresRoutes(): Hono {
  const app = new Hono();
  app.route("/", crearRoute());
  app.route("/", turnoRoute());
  app.route("/", publicarRoute());
  app.route("/", descartarRoute());
  return app;
}
