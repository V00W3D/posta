// TYPE: Functional
// ROLE: Endpoint POST /recovery/reset de auth.
// RESPONSIBILITY: Resetear la contraseña revocando todo (200 {reset:true}).
// MAIN OPERATION: recoveryResetHandler resetea la contraseña (la ruta la pone routes.ts).

import { RecoveryResetInput } from '../contracts/recovery.ts';
import { resetearRecovery } from '../services/recovery.ts';
import { handler } from '../../../api/validation.ts';

export const recoveryResetHandler = handler({
	body: RecoveryResetInput,
	handler: async (c, { body }) => {
		await resetearRecovery(body.token, body.new_password, body.cerrar_sesiones ?? true);
		return c.json({ reset: true }, 200);
	},
});
