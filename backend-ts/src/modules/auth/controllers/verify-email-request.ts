// TYPE: Functional
// ROLE: Endpoint POST /verify\/email\/request de auth.
// RESPONSIBILITY: Pedir código de verificación (email_verification, 201 {expires_in_secs}).
// MAIN OPERATION: verifyEmailRequestRoute monta POST /verify\/email\/request con la fábrica de verify.ts.

import { Hono } from "hono";
import { verifyRequest } from "./verify.ts";

export function verifyEmailRequestRoute(): Hono {
  const app = new Hono();
  app.post("/verify\/email\/request", verifyRequest("email_verification"));
  return app;
}
