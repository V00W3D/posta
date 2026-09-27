// TYPE: Functional
// ROLE: Endpoint POST /verify\/phone\/request de auth.
// RESPONSIBILITY: Pedir código de verificación (phone_verification, 201 {expires_in_secs}).
// MAIN OPERATION: verifyPhoneRequestRoute monta POST /verify\/phone\/request con la fábrica compartida.

import { Hono } from "hono";
import { verifyRequest } from "./_compartido.ts";

export function verifyPhoneRequestRoute(): Hono {
  const app = new Hono();
  app.post("/verify\/phone\/request", verifyRequest("phone_verification"));
  return app;
}
