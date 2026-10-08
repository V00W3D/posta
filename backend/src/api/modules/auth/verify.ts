// TYPE: Functional
// ROLE: Endpoints POST /auth/verify/* (pedido y confirmación de códigos).
// RESPONSIBILITY: Declarar los cuatro contratos y resolver el pedido y la
// confirmación con la lógica de códigos en este archivo según el kind.
// MAIN OPERATION: requestEmailVerify (+ 3) are ready Hono apps.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { log } from '../../../api/telemetry.ts';
import { and, desc, eq, gt, isNull, sql } from 'drizzle-orm';
import { orm } from '../../../db.ts';
import { tokens, users } from '../../../schema/auth.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { recordAsync, clearAsync, limit } from '../../middleware/limits.ts';
import { searchCode, consume, emit, code6, mask, type TokenKind } from './tokens.ts';
import { notify } from '../../notify/channel.ts';
import { defineEndpoint, type Ctx } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { nowMs, msOf } from '../../../time.ts';
// Contratos de verificación, antes en contracts/verify.ts.
const str = (min: number, max: number, msg: string) =>
	v.pipe(v.string(), v.minLength(min, msg), v.maxLength(max, msg));

/** Símbolo exportado `VerifyRequestInput`. */
export const VerifyRequestInput = v.object({
	value: str(3, 320, 'el destino no puede estar vacío')
});

/** Símbolo exportado `VerifyConfirmInput`. */
export const VerifyConfirmInput = v.object({
	code: v.pipe(v.string(), v.length(6, 'el código debe medir 6 dígitos'))
});


/**
 * Builds a send-code contract for the given channel path.
 * Every channel shares guards (origin + session + quota) and shape.
 */
const sendContract = (path: string, summary: string): Contract => ({
	path,
	method: 'POST',
	summary,
	tags: ['auth'],
	guards: [enforceOrigin, requireSession, limit('verify')],
	I: [{ from: 'body', schema: VerifyRequestInput }],
	O: v.looseObject({ expires_in_secs: v.number() }),
	outcomes: { 200: 'Código enviado', 400: 'Datos inválidos', 401: 'Sin sesión', 429: 'Demasiados intentos' },
	examples: [{ title: 'pide código', sends: { value: 'j@x.com' }, answers: { expires_in_secs: 900 }, code: 200 }]
});

/**
 * Builds a confirm-code contract for the given channel path.
 * Wrong or reused codes fail with 400; the 5th miss answers 429.
 */
const confirmContract = (path: string, summary: string): Contract => ({
	path,
	method: 'POST',
	summary,
	tags: ['auth'],
	guards: [enforceOrigin, requireSession, limit('verify')],
	I: [{ from: 'body', schema: VerifyConfirmInput }],
	O: v.looseObject({ verified: v.boolean() }),
	outcomes: {
		200: 'Verificado',
		400: 'Código inválido',
		401: 'Sin sesión',
		429: 'Demasiados intentos'
	},
	examples: [{ title: 'confirma código', sends: { code: '123456' }, answers: { verified: true }, code: 200 }]
});

/** Send-code contract for the email channel. */
export const RequestEmailVerifyContract = sendContract('/auth/verify/email/send', 'Send the email verification code.');
/** Send-code contract for the phone channel. */
export const RequestPhoneVerifyContract = sendContract('/auth/verify/phone/send', 'Send the phone verification code.');
/** Confirm-code contract for the email channel. */
export const ConfirmEmailVerifyContract = confirmContract('/auth/verify/email/confirm', 'Confirm the email verification code.');
/** Confirm-code contract for the phone channel. */
export const ConfirmPhoneVerifyContract = confirmContract('/auth/verify/phone/confirm', 'Confirm the phone verification code.');

/**
 * Shared send: asks the service for a code of the given kind.
 * Shared code step: runs the code logic below.
 */
export const runVerifyRequest = async (ctx: Ctx, kind: VerifyKind): Promise<{ expires_in_secs: number }> => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const secs = await requestVerification(ctx.user.userId, kind, String(ctx.body['value']));
	return { expires_in_secs: secs };
};

/**
 * Shared confirm: checks the code of the given kind against its column.
 * Shared code step: runs the code logic below.
 */
export const runVerifyConfirm = async (
	ctx: Ctx,
	kind: VerifyKind,
	column: 'vemail' | 'vphone'
): Promise<{ verified: boolean }> => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await confirmVerification(ctx.user.userId, kind, column, String(ctx.body['code']));
	return { verified: true };
};

/**
 * Ready Hono app answering POST /auth/verify/email/send.
 * Mount it with `app.route('/', requestEmailVerify)`.
 */
export const requestEmailVerify = defineEndpoint(RequestEmailVerifyContract, async (ctx) =>
	runVerifyRequest(ctx, 'email_verify')
);

/**
 * Ready Hono app answering POST /auth/verify/phone/send.
 * Mount it with `app.route('/', requestPhoneVerify)`.
 */
export const requestPhoneVerify = defineEndpoint(RequestPhoneVerifyContract, async (ctx) =>
	runVerifyRequest(ctx, 'phone_verify')
);

/**
 * Ready Hono app answering POST /auth/verify/email/confirm.
 * Mount it with `app.route('/', confirmEmailVerify)`.
 */
export const confirmEmailVerify = defineEndpoint(ConfirmEmailVerifyContract, async (ctx) =>
	runVerifyConfirm(ctx, 'email_verify', 'vemail')
);

/**
 * Ready Hono app answering POST /auth/verify/phone/confirm.
 * Mount it with `app.route('/', confirmPhoneVerify)`.
 */
export const confirmPhoneVerify = defineEndpoint(ConfirmPhoneVerifyContract, async (ctx) =>
	runVerifyConfirm(ctx, 'phone_verify', 'vphone')
);

// Verificación de email/teléfono, antes en services/verify.ts.

/** Símbolo exportado `VERIFY_SECS`. */
export const VERIFY_SECS = 600;
const RESEND_SECS = 60;

/** Símbolo exportado `VerifyKind`. */
export type VerifyKind = 'email_verify' | 'phone_verify';

const error400 = (msg: string): HTTPException => {
	return new HTTPException(400, { message: msg });
}

// Verificación por canal: pide un código y lo envía por la interfaz Canal.
// Propósito: emitir un código solo si el dato existe y aún no está verificado.
// Falla si: falta el dato en el perfil (400), ya verificado (400), formato inválido (400).
/** Símbolo exportado `requestVerification`. */
export const requestVerification = async (
	userId: string,
	kind: VerifyKind,
	value: string
): Promise<number> => {
	const target = kind === 'email_verify' ? value.trim().toLowerCase() : value.trim();
	if (!target) throw error400('Datos inválidos: el destino no puede estar vacío');
	if (kind === 'email_verify' && (!target.includes('@') || !target.includes('.'))) {
		throw error400('Datos inválidos: dirección inválida');
	}
	if (kind === 'phone_verify' && target.length < 6) {
		throw error400('Datos inválidos: el teléfono es muy corto');
	}
	const rows = await orm()
		.select({ email: users.email, phone: users.phone, vemail: users.vemail, vphone: users.vphone })
		.from(users)
		.where(eq(users.id, userId))
		.limit(1);
	const u = rows[0];
	if (!u) throw error400('Datos inválidos: usuario inexistente');
	if (kind === 'email_verify') {
		if (!u.email) throw error400('Datos inválidos: no cargaste ningún email');
		if (u.vemail) throw error400('Datos inválidos: el email ya está verificado');
	} else {
		if (!u.phone) throw error400('Datos inválidos: no cargaste ningún teléfono');
		if (u.vphone) throw error400('Datos inválidos: el teléfono ya está verificado');
	}
	// Reenvío: si el último código vigente se emitió hace menos de 60 s → 429.
	const previous = await orm()
		.select({ createdAt: tokens.createdAt })
		.from(tokens)
		.where(
			and(
				eq(tokens.userId, userId),
				eq(tokens.kind, kind as TokenKind),
				isNull(tokens.usedAt),
				isNull(tokens.revokedAt),
				gt(tokens.expiresAt, sql`now()`)
			)
		)
		.orderBy(desc(tokens.createdAt))
		.limit(1);
	if (previous[0]) {
		const elapsedSecs = (nowMs() - msOf(previous[0].createdAt)) / 1000;
		if (elapsedSecs < RESEND_SECS) {
			const waitSecs = Math.ceil(RESEND_SECS - elapsedSecs);
			throw new HTTPException(429, {
				message: 'Esperá antes de pedir otro código',
				cause: { retryAfterSecs: waitSecs }
			});
		}
	}
	const code = code6();
	await emit({
		userId,
		kind: kind as TokenKind,
		ttlSecs: VERIFY_SECS,
		payload: target,
		code
	});
	log.info(
		JSON.stringify({
			evento: 'código de verificación enviado (sin SMTP/SMS real)',
			destino: mask(target)
		})
	);
	void notify({
		to: target,
		template: kind === 'email_verify' ? 'verificar_email' : 'verificar_telefono',
		data: { codigo: code }
	});
	return VERIFY_SECS;
}

// Confirma el código en un solo uso; al 5to fallo queda bloqueado (429).
// Propósito: validar el código sin oráculo; inválido, vencido o reutilizado dan el mismo 400.
// Falla si: código erróneo/ausente/vencido/reusado (400), bloqueado por intentos o rate-limit (429).
/** Símbolo exportado `confirmVerification`. */
export const confirmVerification = async (
	userId: string,
	kind: VerifyKind,
	column: 'vemail' | 'vphone',
	code: string
): Promise<void> => {
	const waitSecs = await recordAsync('verify', `${userId}:${kind}`);
	if (waitSecs != null)
		throw new HTTPException(429, {
			message: 'Demasiados intentos',
			cause: { retryAfterSecs: waitSecs }
		});
	let row;
	try {
		row = await searchCode(userId, kind as TokenKind, code);
	} catch (e) {
		if (e instanceof HTTPException && e.status === 401)
			throw error400('Datos inválidos: código inválido o vencido');
		throw e;
	}
	await clearAsync('verify', `${userId}:${kind}`);
	await consume(row.id);
	await orm()
		.update(users)
		.set(column === 'vemail' ? { vemail: row.payload ?? '' } : { vphone: row.payload ?? '' })
		.where(eq(users.id, userId));
}
