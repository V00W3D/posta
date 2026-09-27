// TYPE: Functional
// ROLE: Endpoint POST /recovery/reset de auth.
// RESPONSIBILITY: Resetear la contraseña revocando todo (200 {reset:true}).
// MAIN OPERATION: recoveryResetRoute monta POST /recovery/reset.

import { Hono } from "hono";
import { parseBody } from "../../../utils/valibot.ts";
import { RecoveryResetInput } from "../contracts/recovery.ts";
import { resetearRecovery } from "../services/recovery.ts";

export function recoveryResetRoute(): Hono {
  const app = new Hono();
  app.post("/recovery/reset", async (c) => {
    const input = await parseBody(RecoveryResetInput, c);
    await resetearRecovery(input.token, input.new_password);
    return c.json({ reset: true }, 200);
  });
  return app;
}
