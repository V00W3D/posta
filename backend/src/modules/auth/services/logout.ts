// TYPE: Functional
// ROLE: Cierre de sesión (revoca la familia del token session).
// RESPONSIBILITY: Revocar la familia de la sesión actual, sin nada de HTTP.
// MAIN OPERATION: cerrarSesion — revoca; idempotente (revocar dos veces sigue siendo éxito).

import { log } from '../../../config/logger.ts';
import { revocarFamilia } from './tokens.ts';

// Cierra la sesión revocando su familia entera.
export async function cerrarSesion(
	_sessionId: string,
	userId: string,
	familyId: string | null,
	ip: string
): Promise<void> {
	if (familyId) await revocarFamilia(familyId);
	log.info(JSON.stringify({ evento: 'sesión cerrada', ...{ userId, ip } }));
}
