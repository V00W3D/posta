// TYPE: Functional
// ROLE: Endpoint DELETE /me de baja voluntaria (AUTH-12).
// RESPONSIBILITY: Validar la clave y delegar a baja.ts sin SQL propio.
// MAIN OPERATION: bajaPropiaHandler — 200 con aviso de 30 días o 400 por campo.

import { log } from '../../../config/logger.ts';
import { usuarioDe, clearSessionCookie, ipDe } from '../guard.ts';
import { darDeBajaPropia } from '../services/baja.ts';
import { BajaPropiaInput } from '../contracts/cuenta.ts';
import { handler } from '../../../utils/handlers.ts';

// Da de baja la cuenta propia; limpia la cookie porque las sesiones quedan revocadas.
export const bajaPropiaHandler = handler({
	body: BajaPropiaInput,
	handler: async (c, { body }) => {
		const me = usuarioDe(c);
		await darDeBajaPropia(me.userId, body.password);
		log.info(JSON.stringify({ evento: 'baja voluntaria', ...{ userId: me.userId, ip: ipDe(c) } }));
		return c.json({ baja: true, dias_restaurar: 30 }, 200, { 'Set-Cookie': clearSessionCookie() });
	}
});
