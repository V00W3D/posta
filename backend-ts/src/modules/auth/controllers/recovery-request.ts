// TYPE: Functional
// ROLE: Endpoint POST /recovery/request de auth.
// RESPONSIBILITY: Pedir recovery sin oráculo (200 {expires_in_secs}).
// MAIN OPERATION: recoveryRequestHandler pide recovery con 429 a los 5 pedidos (la ruta la pone routes.ts).

import type { Context } from "hono";
import { ipDe } from "../../../utils/auth.ts";
import { parseBody } from "../../../utils/valibot.ts";
import { RecoveryRequestInput } from "../contracts/recovery.ts";
import { pedirRecovery } from "../services/recovery.ts";

// Recovery: siempre 200 sin oráculo (429 con 5 pedidos/email/15min); reset revoca todo.
export async function recoveryRequestHandler(c: Context): Promise<Response> {
  const input = await parseBody(RecoveryRequestInput, c);
  const secs = await pedirRecovery(input.email, ipDe(c));
  return c.json({ expires_in_secs: secs }, 200);
}
