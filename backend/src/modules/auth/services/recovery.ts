// TYPE: Functional
// ROLE: Recovery de clave (siempre 200 sin oráculo) vía tokens.*.
// RESPONSIBILITY: Emitir tokens de reseteo y rotar la clave revocando sesiones, sin HTTP.
// MAIN OPERATION: pedir/recovery y resetearRecovery — emite y resetea; falla si (401 token, 429 abuso).

import { and, eq } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { users } from '../../../schema.ts';
import { HTTPException } from 'hono/http-exception';
import { anotar } from './limites.ts';
import { buscarLargo, consumir, emitir, revocarUsuario } from './tokens.ts';
import { enmascarar } from './codigos.ts';

// Hashea una clave con Argon2id (Bun nativo).
async function hashPassword(plain: string): Promise<string> {
	return Bun.password.hash(plain, { algorithm: 'argon2id' });
}

const RECOVERY_SECS = 3600;

// Recovery: siempre 200 sin oráculo (429 con 5 pedidos/email/15min).
// Excepción autorizada al "jamás en claro": el enlace con el token viaja al log
// como canal simulado (sin SMTP real).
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
		const emitido = await emitir({
			userId: found.id,
			kind: 'recovery',
			ttlSecs: RECOVERY_SECS,
			payload: mail,
			ip
		});
		console.info(
			JSON.stringify({
				evento: 'enlace de recovery (sin SMTP real)',
				destino: enmascarar(mail),
				token: emitido.crudo
			})
		);
	}
	console.info(JSON.stringify({ evento: 'pedido de recovery', ...{ ip } }));
	return RECOVERY_SECS;
}

// Resetea la clave con el token (un solo uso) y revoca todas las sesiones.
export async function resetearRecovery(token: string, newPassword: string): Promise<void> {
	const row = await buscarLargo(token);
	if (row.kind !== 'recovery') throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await consumir(row.id);
	const passHash = await hashPassword(newPassword);
	await orm().update(users).set({ passHash }).where(eq(users.id, row.userId));
	await revocarUsuario(row.userId, 'session');
	console.info(JSON.stringify({ evento: 'clave reseteada por recovery', ...{ userId: row.userId } }));
}
