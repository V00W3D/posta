// TYPE: Functional
// ROLE: Endpoint POST /recovery/reset de auth.
// RESPONSIBILITY: Resetear la contraseña revocando todo (200 {reset:true}).
// MAIN OPERATION: recoveryResetHandler resetea la contraseña (la ruta la pone routes.ts).

import type { Context } from "hono";
import * as v from "valibot";
import { RecoveryResetInput } from "../contracts/recovery.ts";
import { resetearRecovery } from "../services/recovery.ts";

export async function recoveryResetHandler(c: Context): Promise<Response> {
  const input = c.req.valid("json" as never) as v.InferOutput<typeof RecoveryResetInput>;
  await resetearRecovery(input.token, input.new_password);
  return c.json({ reset: true }, 200);
}
