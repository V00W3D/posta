// TYPE: Functional
// ROLE: Endpoint POST /recovery/reset de auth.
// RESPONSIBILITY: Resetear la contraseña revocando todo (200 {reset:true}).
// MAIN OPERATION: recoveryResetHandler resetea la contraseña (la ruta la pone routes.ts).

import { RecoveryResetInput } from '../contracts/recovery.ts';
import { resetearRecovery } from '../services/recovery.ts';
import { crearHandler } from '../../../utils/handlers.ts';

export const recoveryResetHandler = crearHandler({
	body: RecoveryResetInput,
	handler: async (c, { body }) => {
		await resetearRecovery(body.token, body.new_password);
		return c.json({ reset: true }, 200);
	},
});
