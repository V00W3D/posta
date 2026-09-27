// TYPE: Functional
// ROLE: Mapa de rutas de borradores: método+path → handler, sin lógica propia.
// RESPONSIBILITY: Declarar las 4 rutas (crear/turno/publicar/descartar) con Location e idempotencia de publicar.
// MAIN OPERATION: borradoresRoutes monta crear/turno/publicar/descartar.

import { Hono } from "hono";
import { crearHandler } from "./controllers/crear.ts";
import { turnoHandler } from "./controllers/turno.ts";
import { publicarHandler } from "./controllers/publicar.ts";
import { descartarHandler } from "./controllers/descartar.ts";

export function borradoresRoutes(): Hono {
  const app = new Hono();
  app.post("/borradores", crearHandler);
  app.post("/borradores/:id/turno", turnoHandler);
  app.post("/borradores/:id/publicar", publicarHandler);
  app.delete("/borradores/:id", descartarHandler);
  return app;
}
