// TYPE: Functional
// ROLE: Endpoint POST /verify\/email\/confirm de auth.
// RESPONSIBILITY: Confirmar código (email_verification, 200 {verified:true}, 401/429).
// MAIN OPERATION: verifyEmailConfirmRoute monta POST /verify\/email\/confirm con la fábrica compartida.

import { Hono } from "hono";
import { verifyConfirm } from "./_compartido.ts";

export function verifyEmailConfirmRoute(): Hono {
  const app = new Hono();
  app.post("/verify\/email\/confirm", verifyConfirm("email_verification", "vemail"));
  return app;
}
