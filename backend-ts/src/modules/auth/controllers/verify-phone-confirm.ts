// TYPE: Functional
// ROLE: Endpoint POST /verify\/phone\/confirm de auth.
// RESPONSIBILITY: Confirmar código (phone_verification, 200 {verified:true}, 401/429).
// MAIN OPERATION: verifyPhoneConfirmRoute monta POST /verify\/phone\/confirm con la fábrica compartida.

import { Hono } from "hono";
import { verifyConfirm } from "./_compartido.ts";

export function verifyPhoneConfirmRoute(): Hono {
  const app = new Hono();
  app.post("/verify\/phone\/confirm", verifyConfirm("phone_verification", "vphone"));
  return app;
}
