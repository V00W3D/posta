// TYPE: Functional
// ROLE: Endpoint POST /recovery/request de auth.
// RESPONSIBILITY: Pedir recovery sin oráculo (200 {expires_in_secs}).
// MAIN OPERATION: recoveryRequestRoute monta POST /recovery/request.

import { Hono } from "hono";
import { ipDe } from "../../../utils/auth.ts";
import { RecoveryRequestInput, parseBody } from "../contracts/contracts.ts";
import { pedirRecovery } from "../services/auth.ts";

export function recoveryRequestRoute(): Hono {
  const app = new Hono();
  // Recovery: siempre 200 sin oráculo (429 con 5 pedidos/email/15min); reset revoca todo.
  app.post("/recovery/request", async (c) => {
    const input = await parseBody(RecoveryRequestInput, c);
    const secs = await pedirRecovery(input.email, ipDe(c));
    return c.json({ expires_in_secs: secs }, 200);
  });
  return app;
}
