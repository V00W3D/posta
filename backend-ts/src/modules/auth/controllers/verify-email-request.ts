// TYPE: Functional
// ROLE: Endpoint POST /verify\/email\/request de auth.
// RESPONSIBILITY: Pedir código de verificación (email_verification, 201 {expires_in_secs}).
// MAIN OPERATION: verifyEmailRequestRoute monta POST /verify\/email\/request con la fábrica compartida.

import { Hono } from "hono";
import { verifyRequest } from "./_compartido.ts";

export function verifyEmailRequestRoute(): Hono {
  const app = new Hono();
  app.post("/verify\/email\/request", verifyRequest("email_verification"));
  return app;
}
