// TYPE: Functional
// ROLE: Verificación de email/teléfono (código de 6 dígitos vía tokens.* y Canal).
// RESPONSIBILITY: Emitir y confirmar códigos por canal, sin nada de HTTP.
// MAIN OPERATION: pedir/confirmarVerificacion — emite y valida; falla si (400 destino, 401 código, 429 reintentos).

import { log } from '../../../config/logger.ts';
import { eq } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { users } from '../../../schema.ts';
import { HTTPException } from 'hono/http-exception';
import { anotarAsync, limpiarAsync } from './limites.ts';
import { buscarCodigo, consumir, emitir, type TokenKind } from './tokens.ts';
import { codigo6, enmascarar } from './codigos.ts';
import { notificar } from '../../notificar/canal.ts';

const VERIFY_SECS = 900;

export type VerifyKind = 'verify_email' | 'verify_phone';

function error400(msg: string): HTTPException {
	return new HTTPException(400, { message: msg });
}

// Verificación por canal: pide un código y lo envía por la interfaz Canal.
// Propósito: emitir un código solo si el dato existe y aún no está verificado.
// Falla si: falta el dato en el perfil (400), ya verificado (400), formato inválido (400).
export async function pedirVerificacion(
	userId: string,
	kind: VerifyKind,
	value: string
): Promise<number> {
	const dest = kind === 'verify_email' ? value.trim().toLowerCase() : value.trim();
	if (!dest) throw error400('Datos inválidos: el destino no puede estar vacío');
	if (kind === 'verify_email' && (!dest.includes('@') || !dest.includes('.'))) {
		throw error400('Datos inválidos: dirección inválida');
	}
	if (kind === 'verify_phone' && dest.length < 6) {
		throw error400('Datos inválidos: el teléfono es muy corto');
	}
	const filas = await orm()
		.select({ email: users.email, phone: users.phone, vemail: users.vemail, vphone: users.vphone })
		.from(users)
		.where(eq(users.id, userId))
		.limit(1);
	const u = filas[0];
	if (!u) throw error400('Datos inválidos: usuario inexistente');
	if (kind === 'verify_email') {
		if (!u.email) throw error400('Datos inválidos: no cargaste ningún email');
		if (u.vemail) throw error400('Datos inválidos: el email ya está verificado');
	} else {
		if (!u.phone) throw error400('Datos inválidos: no cargaste ningún teléfono');
		if (u.vphone) throw error400('Datos inválidos: el teléfono ya está verificado');
	}
	const code = codigo6();
	await emitir({
		userId,
		kind: kind as TokenKind,
		ttlSecs: VERIFY_SECS,
		payload: dest,
		codigo: code
	});
	log.info(
		JSON.stringify({
			evento: 'código de verificación enviado (sin SMTP/SMS real)',
			destino: enmascarar(dest)
		})
	);
	void notificar({
		destino: dest,
		plantilla: kind === 'verify_email' ? 'verificar_email' : 'verificar_telefono',
		datos: { codigo: code }
	});
	return VERIFY_SECS;
}

// Confirma el código en un solo uso; al 5to fallo queda bloqueado (429).
// Propósito: validar el código sin oráculo; inválido, vencido o reutilizado dan el mismo 400.
// Falla si: código erróneo/ausente/vencido/reusado (400), bloqueado por intentos o rate-limit (429).
export async function confirmarVerificacion(
	userId: string,
	kind: VerifyKind,
	columna: 'vemail' | 'vphone',
	code: string
): Promise<void> {
	const espera = await anotarAsync('verify', `${userId}:${kind}`);
	if (espera != null)
		throw new HTTPException(429, {
			message: 'Demasiados intentos',
			cause: { retryAfterSecs: espera }
		});
	let row;
	try {
		row = await buscarCodigo(userId, kind as TokenKind, code);
	} catch (e) {
		if (e instanceof HTTPException && e.status === 401)
			throw error400('Datos inválidos: código inválido o vencido');
		throw e;
	}
	await limpiarAsync('verify', `${userId}:${kind}`);
	await consumir(row.id);
	await orm()
		.update(users)
		.set(columna === 'vemail' ? { vemail: row.payload ?? '' } : { vphone: row.payload ?? '' })
		.where(eq(users.id, userId));
}
