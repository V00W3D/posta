// TYPE: Functional
// ROLE: Cierre de sesión espejo de services/logout.rs (revoca access + familia refresh).
// RESPONSIBILITY: Revocar la sesión del portador, sin nada de HTTP.
// MAIN OPERATION: cerrarSesion — revoca; idempotente (revocar dos veces sigue siendo éxito).

import { and, eq, inArray, isNull } from 'drizzle-orm';
import { sql } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import { orm } from '../../../config/pgsql.ts';
import { refreshTokens, sessions } from '../../../schema.ts';

// Huella SHA-256 para guardar tokens sin guardar el crudo.
function hashToken(token: string): string {
	return createHash('sha256').update(token, 'utf8').digest('hex');
}

// Cierra la sesión del portador + familia del refresh.
export async function cerrarSesion(
	sessionId: string,
	userId: string,
	refreshCrudo: string | null,
	ip: string
): Promise<void> {
	await orm()
		.update(sessions)
		.set({ revokedAt: sql`now()` })
		.where(and(eq(sessions.id, sessionId), isNull(sessions.revokedAt)));
	if (refreshCrudo) {
		const fams = await orm()
			.select({ familia: refreshTokens.familia })
			.from(refreshTokens)
			.where(eq(refreshTokens.tokenHash, hashToken(refreshCrudo.trim())));
		const lista = [...new Set(fams.map((f) => f.familia))];
		if (lista.length > 0) {
			await orm()
				.update(refreshTokens)
				.set({ revocadoAt: sql`now()` })
				.where(and(inArray(refreshTokens.familia, lista), isNull(refreshTokens.revocadoAt)));
		}
	}
	console.info(JSON.stringify({ evento: 'sesión cerrada', ...{ userId, ip } }));
}
