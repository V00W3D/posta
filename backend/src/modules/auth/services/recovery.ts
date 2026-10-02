// TYPE: Functional
// ROLE: Recovery de clave (siempre 200 sin oráculo) vía tokens.*.
// RESPONSIBILITY: Emitir tokens de reseteo y rotar la clave revocando sesiones, sin HTTP.
// MAIN OPERATION: pedir/recovery y resetearRecovery — emite y resetea; falla si (401 token, 429 abuso).

import { log } from '../../../config/logger.ts';
import { and, eq } from 'drizzle-orm';
import { createHash, randomBytes } from 'node:crypto';
import { orm } from '../../../config/pgsql.ts';
import { users } from '../../../schema.ts';
import { HTTPException } from 'hono/http-exception';
import { anotarAsync } from './limites.ts';
import { buscarLargo, consumir, emitir, revocarUsuario } from './tokens.ts';
import { notificar } from '../../../api/notify/channel.ts';

// Hashea una clave con Argon2id (Bun nativo).
async function hashPassword(plain: string): Promise<string> {
	return Bun.password.hash(plain, { algorithm: 'argon2id' });
}

const RECOVERY_SECS = 3600;

// Error único del reset: 400 con el mismo mensaje para token inválido,
// vencido o reutilizado (sin oráculo; distinto del 401 de sesión).
// Mensaje canónico de la card AUTH-11: «Este enlace ya no sirve».
function resetInvalido(): HTTPException {
	return new HTTPException(400, { message: 'Este enlace ya no sirve' });
}

// Trabajo ficticio para igualar el tiempo cuando el email no existe:
// mismo hash + demora base que también paga el camino feliz, para que
// medir la respuesta no revele si la cuenta existe.
async function igualarTiempo(): Promise<void> {
	createHash('sha256').update(randomBytes(32)).digest('hex');
	await Bun.sleep(120);
}

// Recovery: siempre 200 sin oráculo (429 con 5 pedidos/email/15min).
// El enlace viaja por la interfaz Canal (log en dev/test, smtp/sms por entorno).
export async function pedirRecovery(email: string, ip: string): Promise<number> {
	const mail = email.trim().toLowerCase();
	const espera = await anotarAsync('recovery', mail);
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
		const emitido = await emitir({
			userId: found.id,
			kind: 'recovery',
			ttlSecs: RECOVERY_SECS,
			payload: mail,
			ip
		});
		await igualarTiempo();
		void notificar({
			destino: mail,
			plantilla: 'recovery',
			datos: { enlace: `/account-recovery/reset?token=${emitido.crudo}` }
		});
	} else {
		await igualarTiempo();
	}
	log.info(JSON.stringify({ evento: 'pedido de recovery', ...{ ip } }));
	return RECOVERY_SECS;
}

// Resetea la clave con el token (un solo uso). Revoca todas las sesiones
// solo si se pidió (cerrarSesiones, por defecto true: la casilla del
// formulario viene tildada). La clave se valida en el contrato.
export async function resetearRecovery(
	token: string,
	newPassword: string,
	cerrarSesiones = true
): Promise<void> {
	let row;
	try {
		row = await buscarLargo(token);
	} catch (e) {
		if (e instanceof HTTPException && e.status === 401) throw resetInvalido();
		throw e;
	}
	if (row.kind !== 'recovery') throw resetInvalido();
	try {
		await consumir(row.id);
	} catch (e) {
		if (e instanceof HTTPException && e.status === 401) throw resetInvalido();
		throw e;
	}
	const passHash = await hashPassword(newPassword);
	await orm().update(users).set({ passHash }).where(eq(users.id, row.userId));
	if (cerrarSesiones) await revocarUsuario(row.userId, 'session');
	log.info(JSON.stringify({ evento: 'clave reseteada por recovery', ...{ userId: row.userId } }));
}
