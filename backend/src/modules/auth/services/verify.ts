// TYPE: Functional
// ROLE: Verificación de email/teléfono espejo de services/verify.rs (código de 6 dígitos).
// RESPONSIBILITY: Emitir y confirmar códigos por canal al log, sin nada de HTTP.
// MAIN OPERATION: pedir/confirmarVerificacion — emite y valida; falla si (400 destino, 401 código, 429 reintentos).

import { and, eq, gt, isNull } from 'drizzle-orm';
import { sql } from 'drizzle-orm';
import { createHash, timingSafeEqual } from 'node:crypto';
import { orm } from '../../../config/pgsql.ts';
import { userTokens, users } from '../../../schema.ts';
import { HTTPException } from 'hono/http-exception';
import { anotar, limpiar } from './limites.ts';
import { codigo6, enmascarar } from './codigos.ts';

// Huella SHA-256 para guardar tokens sin guardar el crudo.
function hashToken(token: string): string {
	return createHash('sha256').update(token, 'utf8').digest('hex');
}

// Compara huellas en tiempo constante, sin cortocircuito.
function ctEq(a: string, b: string): boolean {
	const x = Buffer.from(a, 'utf8');
	const y = Buffer.from(b, 'utf8');
	if (x.length !== y.length) return false;
	return timingSafeEqual(x, y);
}

const VERIFY_SECS = 900;

export type VerifyKind = 'email_verification' | 'phone_verification';

// Verificación por canal (de mentira al log): pide un código.
export async function pedirVerificacion(
	userId: string,
	kind: VerifyKind,
	value: string
): Promise<number> {
	const dest = kind === 'email_verification' ? value.trim().toLowerCase() : value.trim();
	if (kind === 'email_verification' && (!dest.includes('@') || !dest.includes('.'))) {
		throw new HTTPException(400, { message: 'Datos inválidos: ' + 'dirección inválida' });
	}
	if (kind === 'phone_verification' && dest.length < 6) {
		throw new HTTPException(400, { message: 'Datos inválidos: ' + 'el teléfono es muy corto' });
	}
	const code = codigo6();
	await orm()
		.delete(userTokens)
		.where(
			and(eq(userTokens.userId, userId), eq(userTokens.kind, kind), isNull(userTokens.usedAt))
		);
	await orm().insert(userTokens).values({
		userId,
		kind,
		tokenHash: hashToken(code),
		payload: dest,
		expiresAt: sql`NOW() + (15 * INTERVAL '1 minute')`
	} as never);
	console.info(JSON.stringify({ evento: 'código de verificación enviado (sin SMTP/SMS real)', ...{ destino: enmascarar(dest) } }));
	return VERIFY_SECS;
}

// Confirma el código; al 5to fallo lo invalida (429).
export async function confirmarVerificacion(
	userId: string,
	kind: VerifyKind,
	columna: 'vemail' | 'vphone',
	code: string
): Promise<void> {
	const filas = await orm()
		.select({
			id: userTokens.id,
			tokenHash: userTokens.tokenHash,
			payload: userTokens.payload
		})
		.from(userTokens)
		.where(
			and(
				eq(userTokens.userId, userId),
				eq(userTokens.kind, kind),
				isNull(userTokens.usedAt),
				gt(userTokens.expiresAt, sql`now()`)
			)
		)
		.limit(1);
	const row = filas[0];
	if (!row) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	if (!ctEq(row.tokenHash, hashToken(code.trim()))) {
		const espera = anotar(`verify:${kind}`, `${userId}:${kind}`);
		if (espera != null) {
			await orm()
				.update(userTokens)
				.set({ usedAt: sql`now()` })
				.where(eq(userTokens.id, row.id));
			throw new HTTPException(429, {
				message: 'Demasiados intentos',
				cause: { retryAfterSecs: espera }
			});
		}
		throw new HTTPException(401, { message: 'Credenciales inválidas' });
	}
	limpiar(`verify:${kind}`, `${userId}:${kind}`);
	await orm().update(userTokens).set({ usedAt: sql`now()` }).where(eq(userTokens.id, row.id));
	await orm()
		.update(users)
		.set(columna === 'vemail' ? { vemail: row.payload ?? '' } : { vphone: row.payload ?? '' })
		.where(eq(users.id, userId));
}
