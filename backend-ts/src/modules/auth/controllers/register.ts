// TYPE: Functional
// ROLE: Endpoint POST /register de auth.
// RESPONSIBILITY: Crear la cuenta (201 {user_id} + Location) delegando a services.
// MAIN OPERATION: registerHandler crea la cuenta sin sesión (la ruta la pone routes.ts).

import { RegisterInput } from '../contracts/register.ts';
import { registrar } from '../services/register.ts';
import { crearHandler } from '../../../utils/handlers.ts';

// Crea la cuenta (sin sesión); 201 {user_id} + Location: /admin/users/{id}.
export const registerHandler = crearHandler({
	body: RegisterInput,
	handler: async (c, { body }) => {
		const userId = await registrar(body);
		c.header('Location', `/admin/users/${userId}`);
		return c.json({ user_id: userId }, 201);
	},
});
