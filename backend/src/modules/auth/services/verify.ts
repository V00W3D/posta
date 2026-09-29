// TYPE: Functional
// ROLE: Verificación de email/teléfono (código de 6 dígitos vía tokens.*).
// RESPONSIBILITY: Emitir y confirmar códigos por canal al log, sin nada de HTTP.
// MAIN OPERATION: pedir/confirmarVerificacion — emite y valida; falla si (400 destino, 401 código, 429 reintentos).

import { eq } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { users } from '../../../schema.ts';
import { HTTPException } from 'hono/http-exception';
import { anotar, limpiar } from './limites.ts';
import { buscarCodigo, consumir, emitir, type TokenKind } from './tokens.ts';
import { codigo6, enmascarar } from './codigos.ts';

const VERIFY_SECS = 900;

export type VerifyKind = 'verify_email' | 'verify_phone';

// Verificación por canal (de mentira al log): pide un código.
// Excepción autorizada al "jamás en claro": el código viaja al log como canal simulado.
export async function pedirVerificacion(
	userId: string,
	kind: VerifyKind,
	value: string
): Promise<number> {
	const dest = kind === 'verify_email' ? value.trim().toLowerCase() : value.trim();
	if (kind === 'verify_email' && (!dest.includes('@') || !dest.includes('.'))) {
		throw new HTTPException(400, { message: 'Datos inválidos: ' + 'dirección inválida' });
	}
	if (kind === 'verify_phone' && dest.length < 6) {
		throw new HTTPException(400, { message: 'Datos inválidos: ' + 'el teléfono es muy corto' });
	}
	const code = codigo6();
	await emitir({
		userId,
		kind: kind as TokenKind,
		ttlSecs: VERIFY_SECS,
		payload: dest,
		codigo: code
	});
	console.info(
		JSON.stringify({
			evento: 'código de verificación enviado (sin SMTP/SMS real)',
			destino: enmascarar(dest),
			codigo: code
		})
	);
	return VERIFY_SECS;
}

// Confirma el código en un solo uso; al 5to fallo queda bloqueado (429).
export async function confirmarVerificacion(
	userId: string,
	kind: VerifyKind,
	columna: 'vemail' | 'vphone',
	code: string
): Promise<void> {
	const espera = anotar(`verify:${kind}`, `${userId}:${kind}`);
	if (espera != null)
		throw new HTTPException(429, {
			message: 'Demasiados intentos',
			cause: { retryAfterSecs: espera }
		});
	const row = await buscarCodigo(userId, kind as TokenKind, code);
	limpiar(`verify:${kind}`, `${userId}:${kind}`);
	await consumir(row.id);
	await orm()
		.update(users)
		.set(columna === 'vemail' ? { vemail: row.payload ?? '' } : { vphone: row.payload ?? '' })
		.where(eq(users.id, userId));
}
