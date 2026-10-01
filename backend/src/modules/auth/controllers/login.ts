// TYPE: Functional
// ROLE: Endpoint POST /login de auth.
// RESPONSIBILITY: Abrir sesión única (200 {user_id,username,tipo_cuenta,rol,email_verificado} + cookie posta_sid).
// MAIN OPERATION: loginHandler abre sesión vía tokens.* (la ruta la pone routes.ts).

import { setSessionCookie, ipDe } from '../guard.ts';
import { LoginInput } from '../contracts/login.ts';
import { abrirSesion } from '../services/login.ts';
import { handler } from '../../../utils/handlers.ts';

// Abre la sesión única y la deja en la cookie posta_sid; el body no trae ningún token.
export const loginHandler = handler({
	body: LoginInput,
	handler: async (c, { body }) => {
		const out = await abrirSesion(
			body.identifier,
			body.password,
			c.req.header('user-agent') ?? '',
			ipDe(c),
			body.recordarme ?? false
		);
		c.header('Set-Cookie', setSessionCookie(out.crudo, out.persistente));
		return c.json({ user_id: out.userId, username: out.username, tipo_cuenta: out.tipoCuenta, rol: out.rol, email_verificado: out.emailVerificado, terminos_aceptados: out.terminosAceptados, terminos_version: out.terminosVersion, ...(out.restaurada ? { restaurada: true } : {}) }, 200);
	},
});
