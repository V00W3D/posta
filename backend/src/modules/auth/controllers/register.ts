// TYPE: Functional
// ROLE: Endpoint POST /register de auth.
// RESPONSIBILITY: Crear la cuenta (201 {user_id} + Location) delegando a services.
// MAIN OPERATION: registerHandler crea la cuenta sin sesión (la ruta la pone routes.ts).

import { RegisterInput } from '../contracts/register.ts';
import { registrar } from '../services/register.ts';
import { idempotente, huellaDe } from '../../../utils/idempotencia.ts';
import { handler } from '../../../utils/handlers.ts';

// Crea la cuenta (sin sesión); 201 {user_id} + Location: /admin/users/{id}.
// Idempotency-Key uuid v4 opcional (FUND-03): el reintento con la misma key
// reusa el 201 sin crear otro usuario. Sin token, sin cookie, sin sesión.
export const registerHandler = handler({
	body: RegisterInput,
	handler: async (c, { body }) => {
		return idempotente(
			c,
			'register',
			async () => {
			const userId = await registrar(body);
			const cuerpo = JSON.stringify({ user_id: userId });
			return { cuerpo, location: `/admin/users/${userId}`, status: 201 };
		},
			huellaDe(body)
		);
	},
});
