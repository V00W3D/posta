// TYPE: Functional
// ROLE: Endpoint POST /logout de auth.
// RESPONSIBILITY: Cerrar sesión del portador + familia refresh (200 {revoked:true}).
// MAIN OPERATION: logoutHandler cierra sesión exigiendo origen (la ruta la pone routes.ts).

import { usuarioDe, clearRefreshCookie, refreshDeCookie, ipDe } from '../guard.ts';
import { cerrarSesion } from '../services/logout.ts';
import { crearHandler } from '../../../utils/handlers.ts';

// Cierra la sesión del portador + familia del refresh; 200 {revoked:true}, limpia cookie.
export const logoutHandler = crearHandler({
	handler: async (c) => {
		const me = usuarioDe(c);
		await cerrarSesion(me.sessionId, me.userId, refreshDeCookie(c), ipDe(c));
		c.header('Set-Cookie', clearRefreshCookie());
		return c.json({ revoked: true }, 200);
	},
});
