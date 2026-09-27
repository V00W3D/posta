// TYPE: Functional
// ROLE: Mapa de rutas de voz: método+path → middlewares+handler, sin lógica propia.
// RESPONSIBILITY: Declarar POST /voz/transcribir (200 {texto,duracion_secs}).
// MAIN OPERATION: vozRoutes monta la transcripción con sesión exigida por middleware.

import { Hono } from "hono";
import { transcribirHandler } from "./controllers/transcribir.ts";
import { requerirSesion } from "../auth/guard.ts";

export function vozRoutes(): Hono {
  const app = new Hono();
  app.post("/voz/transcribir", requerirSesion, transcribirHandler);
  return app;
}
