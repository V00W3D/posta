// TYPE: Functional
// ROLE: Endpoint POST /auth/register de auth (ruta canónica AUTH-01).
// RESPONSIBILITY: Crear la cuenta con parcela y dejar la sesión abierta (201 usuario público + cookie).
// MAIN OPERATION: registerAuthHandler registra, abre sesión y setea posta_sid (la ruta la pone routes.ts).

import { RegisterInput, normalizarRegister } from '../contracts/register.ts';
import { registrar } from '../services/register.ts';
import { abrirSesion } from '../services/login.ts';
import { setSessionCookie, ipDe } from '../guard.ts';
import { handler } from '../../../utils/handlers.ts';

// Canónica AUTH-01: misma validación y transacción usuario+parcela que
// /register (vía registrar), pero además abre sesión. 201 con el usuario
// público (sin pass_hash, sin token, sin teléfono) + cookie posta_sid.
// La vieja /register queda intacta (sin sesión) para no romper el frontend.
export const registerAuthHandler = handler({
	body: RegisterInput,
	handler: async (c, { body }) => {
		const norm = normalizarRegister(body);
		await registrar(body);
		const out = await abrirSesion(
			norm.username,
			norm.password,
			c.req.header('user-agent') ?? '',
			ipDe(c),
			false
		);
		c.header('Set-Cookie', setSessionCookie(out.crudo, out.persistente));
		return c.json(
			{
				user_id: out.userId,
				username: out.username,
				tipo_cuenta: out.tipoCuenta,
				rol: out.rol,
				terminos_aceptados: out.terminosAceptados,
				terminos_version: out.terminosVersion
			},
			201
		);
	},
});
