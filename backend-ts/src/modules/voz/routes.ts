// TYPE: Functional
// ROLE: Mapa de rutas de voz: método+path → handler, sin lógica propia.
// RESPONSIBILITY: Declarar POST /voz/transcribir (200 {texto,duracion_secs}).
// MAIN OPERATION: vozRoutes monta la transcripción con sesión exigida en el handler.

import { Hono } from "hono";
import { transcribirHandler } from "./controllers/transcribir.ts";

export function vozRoutes(): Hono {
  const app = new Hono();
  app.post("/voz/transcribir", transcribirHandler);
  return app;
}
