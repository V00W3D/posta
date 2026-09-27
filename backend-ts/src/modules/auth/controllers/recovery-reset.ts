// TYPE: Functional
// ROLE: Endpoint POST /recovery/reset de auth.
// RESPONSIBILITY: Resetear la contraseña revocando todo (200 {reset:true}).
// MAIN OPERATION: recoveryResetHandler resetea la contraseña (la ruta la pone routes.ts).

import type { Context } from "hono";
import { parseBody } from "../../../utils/valibot.ts";
import { RecoveryResetInput } from "../contracts/recovery.ts";
import { resetearRecovery } from "../services/recovery.ts";

export async function recoveryResetHandler(c: Context): Promise<Response> {
  const input = await parseBody(RecoveryResetInput, c);
  await resetearRecovery(input.token, input.new_password);
  return c.json({ reset: true }, 200);
}
