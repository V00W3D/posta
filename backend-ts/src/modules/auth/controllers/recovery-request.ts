// TYPE: Functional
// ROLE: Endpoint POST /recovery/request de auth.
// RESPONSIBILITY: Pedir recovery sin oráculo (200 {expires_in_secs}).
// MAIN OPERATION: recoveryRequestHandler pide recovery con 429 a los 5 pedidos (la ruta la pone routes.ts).

import { ipDe } from '../guard.ts';
import { RecoveryRequestInput } from '../contracts/recovery.ts';
import { pedirRecovery } from '../services/recovery.ts';
import { crearHandler } from '../../../utils/handlers.ts';

// Recovery: siempre 200 sin oráculo (429 con 5 pedidos/email/15min); reset revoca todo.
export const recoveryRequestHandler = crearHandler({
	body: RecoveryRequestInput,
	handler: async (c, { body }) => {
		const secs = await pedirRecovery(body.email, ipDe(c));
		return c.json({ expires_in_secs: secs }, 200);
	},
});
