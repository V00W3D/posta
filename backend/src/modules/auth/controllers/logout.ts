// TYPE: Functional
// ROLE: Endpoint POST /logout de auth.
// RESPONSIBILITY: Cerrar la sesión revocando su familia (200 {revoked:true}).
// MAIN OPERATION: logoutHandler cierra sesión exigiendo origen (la ruta la pone routes.ts).

import { usuarioDe, clearSessionCookie, ipDe } from '../guard.ts';
import { cerrarSesion } from '../services/logout.ts';
import { handler } from '../../../utils/handlers.ts';

// Cierra la sesión revocando su familia; 200 {revoked:true}, limpia cookie. Idempotente.
export const logoutHandler = handler({
	handler: async (c) => {
		const me = usuarioDe(c);
		await cerrarSesion(me.sessionId, me.userId, me.familyId, ipDe(c));
		c.header('Set-Cookie', clearSessionCookie());
		return c.json({ revoked: true }, 200);
	},
});
