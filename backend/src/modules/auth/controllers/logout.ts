// TYPE: Functional
// ROLE: Endpoint POST /logout de auth.
// RESPONSIBILITY: Cerrar la sesión revocando su familia, idempotente (siempre 200).
// MAIN OPERATION: logoutHandler cierra sesión exigiendo origen (la ruta la pone routes.ts).

import { log } from '../../../config/logger.ts';
import { clearSessionCookie, sesionDeCookieCruda, ipDe } from '../guard.ts';
import { buscarSesionCruda, revocarFamilia } from '../services/tokens.ts';
import { handler } from '../../../utils/handlers.ts';

// Cierra la sesión revocando su familia si hay cookie válida; sin cookie,
// vencida o revocada también responde 200 {revoked:true} y limpia la cookie.
export const logoutHandler = handler({
	handler: async (c) => {
		const crudo = sesionDeCookieCruda(c);
		if (crudo) {
			try {
				const row = await buscarSesionCruda(crudo);
				if (row.familyId) await revocarFamilia(row.familyId);
				log.info(JSON.stringify({ evento: 'sesión cerrada', userId: row.userId, ip: ipDe(c) }));
			} catch {
				// Idempotente: cookie ausente, vencida o revocada igual sale con 200.
			}
		}
		c.header('Set-Cookie', clearSessionCookie());
		return c.json({ revoked: true }, 200);
	}
});
