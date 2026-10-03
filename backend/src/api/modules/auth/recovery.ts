// TYPE: Functional
// ROLE: Endpoints de recupero (pedido y reseteo, canónicos y alias).
// RESPONSIBILITY: Declarar los cuatro contratos y resolver el pedido y el
// reseteo con la lógica sin oráculo en este archivo.
// MAIN OPERATION: requestRecovery (+ 3) are ready Hono apps.

import * as v from 'valibot';
import { createHash, randomBytes } from 'node:crypto';
import { HTTPException } from 'hono/http-exception';
import { log } from '../../../api/telemetry.ts';
import { and, eq } from 'drizzle-orm';
import { orm } from '../../../db.ts';
import { users } from '../../../schema.ts';
import { ClaveSchema, EmailSchema } from 'posta-shared';
import { exigirOrigen, ipDe } from '../../middleware/auth.ts';
import { anotarAsync, limitar } from '../../middleware/limits.ts';
import { buscarLargo, consumir, emitir, revocarUsuario } from './common.ts';
import { notificar } from '../../notify/channel.ts';
import { defineEndpoint, type Ctx } from '../../mount.ts';
import type { Context } from 'hono';
import type { Contract } from '../../contract.ts';
// Contratos de recovery, antes en contracts/recovery.ts.
const str = (min: number, max: number, msg: string) =>
	v.pipe(v.string(), v.minLength(min, msg), v.maxLength(max, msg));

export const RecoveryRequestInput = v.object({
	email: EmailSchema
});

export const RecoveryResetInput = v.object({
	token: str(1, 128, 'el token no puede estar vacío'),
	new_password: ClaveSchema,
	cerrar_sesiones: v.optional(v.boolean(), true)
});


/**
 * Builds a recovery-request contract for the given path.
 * Always answers 200 (no oracle); 429 after 5 requests per email.
 */
const requestContract = (path: string, summary: string): Contract => ({
	path,
	method: 'POST',
	summary,
	tags: ['auth'],
	guards: [exigirOrigen, limitar('recovery')],
	I: [{ from: 'body', schema: RecoveryRequestInput }],
	O: v.looseObject({ expires_in_secs: v.number() }),
	outcomes: { 200: 'Pedido tomado', 400: 'Datos inválidos', 429: 'Demasiados intentos' },
	examples: [
		{
			title: 'pide recupero',
			sends: { email: 'j@x.com' },
			answers: { expires_in_secs: 900 },
			code: 200
		}
	]
});

/**
 * Builds a recovery-reset contract for the given path.
 * Resets the password revoking every session.
 */
const resetContract = (path: string, summary: string): Contract => ({
	path,
	method: 'POST',
	summary,
	tags: ['auth'],
	guards: [exigirOrigen, limitar('recovery')],
	I: [{ from: 'body', schema: RecoveryResetInput }],
	O: v.looseObject({ reset: v.boolean() }),
	outcomes: { 200: 'Clave nueva', 400: 'Datos inválidos', 429: 'Demasiados intentos' },
	examples: [
		{
			title: 'resetea clave',
			sends: { token: 'abc', new_password: 'nueva12345' },
			answers: { reset: true },
			code: 200
		}
	]
});

/** Recovery request under the compat alias path. */
export const RequestRecoveryContract = requestContract('/recovery/request', 'Request a password recovery email.');
/** Recovery request under the canonical card path. */
export const RequestAccountRecoveryContract = requestContract('/account-recovery', 'Request a password recovery email (canonical).');
/** Recovery reset under the canonical card path. */
export const ResetAccountRecoveryContract = resetContract('/account-recovery/reset', 'Reset the password with a recovery token (canonical).');
/** Recovery reset under the compat alias path. */
export const ResetRecoveryContract = resetContract('/recovery/reset', 'Reset the password with a recovery token.');

/**
 * Shared request: asks the service without revealing if the email exists.
 * Shared request: asks for recovery with the no-oracle logic below.
 */
export const runRecoveryRequest = async (ctx: Ctx, c: Context): Promise<{ expires_in_secs: number }> => {
	const secs = await pedirRecovery(String(ctx.body['email']), ipDe(c));
	return { expires_in_secs: secs };
};

/**
 * Shared reset: swaps the password with the token, closing sessions.
 * Shared reset: swaps the password with the reset logic below.
 */
export const runRecoveryReset = async (ctx: Ctx): Promise<{ reset: boolean }> => {
	const body = ctx.body as { token: string; new_password: string; cerrar_sesiones?: boolean };
	await resetearRecovery(body.token, body.new_password, body.cerrar_sesiones ?? true);
	return { reset: true };
};

/**
 * Ready Hono app answering POST /recovery/request.
 * Mount it with `app.route('/', requestRecovery)`.
 */
export const requestRecovery = defineEndpoint(RequestRecoveryContract, async (ctx, c) => runRecoveryRequest(ctx, c));

/**
 * Ready Hono app answering POST /account-recovery.
 * Mount it with `app.route('/', requestAccountRecovery)`.
 */
export const requestAccountRecovery = defineEndpoint(RequestAccountRecoveryContract, async (ctx, c) =>
	runRecoveryRequest(ctx, c)
);

/**
 * Ready Hono app answering POST /account-recovery/reset.
 * Mount it with `app.route('/', resetAccountRecovery)`.
 */
export const resetAccountRecovery = defineEndpoint(ResetAccountRecoveryContract, async (ctx) => runRecoveryReset(ctx));

/**
 * Ready Hono app answering POST /recovery/reset.
 * Mount it with `app.route('/', resetRecovery)`.
 */
export const resetRecovery = defineEndpoint(ResetRecoveryContract, async (ctx) => runRecoveryReset(ctx));

// Recovery de clave, antes en services/recovery.ts.

// Hashea una clave con Argon2id (Bun nativo).
const hashPassword = async (plain: string): Promise<string> => {
	return Bun.password.hash(plain, { algorithm: 'argon2id' });
}

const RECOVERY_SECS = 3600;

// Error único del reset: 400 con el mismo mensaje para token inválido,
// vencido o reutilizado (sin oráculo; distinto del 401 de sesión).
// Mensaje canónico de la card AUTH-11: «Este enlace ya no sirve».
const resetInvalido = (): HTTPException => {
	return new HTTPException(400, { message: 'Este enlace ya no sirve' });
}

// Trabajo ficticio para igualar el tiempo cuando el email no existe:
// mismo hash + demora base que también paga el camino feliz, para que
// medir la respuesta no revele si la cuenta existe.
const igualarTiempo = async (): Promise<void> => {
	createHash('sha256').update(randomBytes(32)).digest('hex');
	await Bun.sleep(120);
}

// Recovery: siempre 200 sin oráculo (429 con 5 pedidos/email/15min).
// El enlace viaja por la interfaz Canal (log en dev/test, smtp/sms por entorno).
export const pedirRecovery = async (email: string, ip: string): Promise<number> => {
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
export const resetearRecovery = async (
	token: string,
	newPassword: string,
	cerrarSesiones = true
): Promise<void> => {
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
