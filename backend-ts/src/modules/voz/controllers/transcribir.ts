// TYPE: Functional
// ROLE: Endpoint de voz espejo del Rust: transcribe WAV crudo (mismo 413/400/503).
// RESPONSIBILITY: Exigir sesión, pasar el cuerpo al servicio y devolver su resultado.
// MAIN OPERATION: transcribirHandler transcribe (la ruta la pone routes.ts).

import type { Context } from "hono";
import { authUser } from "../../../utils/auth.ts";
import { transcribir } from "../services/voz.ts";

// Sesión exigida (la inferencia consume CPU). Topes y 503 los decide el servicio.
export async function transcribirHandler(c: Context): Promise<Response> {
  await authUser(c);
  const buf = await c.req.arrayBuffer();
  const out = transcribir(c.req.header("content-type") ?? "", buf);
  return c.json(out, 200);
}
