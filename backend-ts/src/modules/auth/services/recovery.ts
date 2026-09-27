// TYPE: Functional
// ROLE: Recovery de clave espejo de services/recovery.rs (siempre 200 sin oráculo).
// RESPONSIBILITY: Emitir tokens de reseteo y rotar la clave revocando sesiones, sin HTTP.
// MAIN OPERATION: pedir/recovery y resetearRecovery — emite y resetea; falla si (401 token, 429 abuso).

import { and, eq, gt, isNull } from 'drizzle-orm';
import { sql } from 'drizzle-orm';
import { hashPassword, generateToken, hashToken, ctEq } from '../../../crypto.ts';
import { orm, log } from '../../../db.ts';
import { refreshTokens, sessions, userTokens, users } from '../../../schema.ts';
import { HTTPException } from 'hono/http-exception';
import { anotar } from './limites.ts';
import { enmascarar } from './codigos.ts';

const RECOVERY_SECS = 3600;

// Recovery: siempre 200 sin oráculo (429 con 5 pedidos/email/15min).
export async function pedirRecovery(email: string, ip: string): Promise<number> {
	const mail = email.trim().toLowerCase();
	const espera = anotar('recovery', mail);
	if (espera != null)
		throw new HTTPException(429, {
			message: 'Demasiados intentos',
			cause: { retryAfterSecs: espera }
		});
	const filas = await orm()
		.select({ id: users.id })
		.from(users)
		.where(and(eq(users.email, mail), eq(users.deleted, false)))
		.limit(1);
	const found = filas[0];
	if (found) {
		const { tokenHash } = generateToken();
		await orm()
			.delete(userTokens)
			.where(
				and(
					eq(userTokens.userId, found.id),
					eq(userTokens.kind, 'password_reset'),
					isNull(userTokens.usedAt)
				)
			);
		await orm().insert(userTokens).values({
			userId: found.id,
			kind: 'password_reset',
			tokenHash,
			payload: mail,
			expiresAt: sql`NOW() + (60 * INTERVAL '1 minute')`
		} as never);
		log('info', 'token de recovery (sin SMTP real)', { destino: enmascarar(mail) });
	}
	log('info', 'pedido de recovery', { ip });
	return RECOVERY_SECS;
}

// Resetea la clave con el token y revoca todas las sesiones.
export async function resetearRecovery(token: string, newPassword: string): Promise<void> {
	const hash = hashToken(token.trim());
	const filas = await orm()
		.select({ id: userTokens.id, userId: userTokens.userId, tokenHash: userTokens.tokenHash })
		.from(userTokens)
		.where(
			and(
				eq(userTokens.kind, 'password_reset'),
				eq(userTokens.tokenHash, hash),
				isNull(userTokens.usedAt),
				gt(userTokens.expiresAt, sql`now()`)
			)
		)
		.limit(1);
	const row = filas[0];
	if (!row || !ctEq(row.tokenHash, hash))
		throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const passHash = await hashPassword(newPassword);
	await orm().transaction(async (t) => {
		await t.update(users).set({ passHash }).where(eq(users.id, row.userId));
		await t.update(userTokens).set({ usedAt: sql`now()` }).where(eq(userTokens.id, row.id));
		await t
			.update(sessions)
			.set({ revokedAt: sql`now()` })
			.where(and(eq(sessions.userId, row.userId), isNull(sessions.revokedAt)));
		await t
			.update(refreshTokens)
			.set({ revocadoAt: sql`now()` })
			.where(and(eq(refreshTokens.userId, row.userId), isNull(refreshTokens.revocadoAt)));
	});
	log('info', 'clave reseteada por recovery', { userId: row.userId });
}
