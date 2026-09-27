// TYPE: Functional
// ROLE: Endpoint de voz espejo del Rust: transcribe WAV crudo (mismo 413/400/503).
// RESPONSIBILITY: Exigir sesión, pasar el cuerpo al servicio y devolver su resultado.
// MAIN OPERATION: vozRoutes monta POST /voz/transcribir (200 {texto,duracion_secs}).

import { Hono } from "hono";
import { authUser } from "../../../utils/auth.ts";
import { transcribir } from "../services/voz.ts";

export function vozRoutes(): Hono {
  const app = new Hono();

  // Sesión exigida (la inferencia consume CPU). Topes y 503 los decide el servicio.
  app.post("/voz/transcribir", async (c) => {
    await authUser(c);
    const buf = await c.req.arrayBuffer();
    const out = transcribir(c.req.header("content-type") ?? "", buf);
    return c.json(out, 200);
  });

  return app;
}
