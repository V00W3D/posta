// TYPE: Functional
// ROLE: Endpoints POST /auth/verify/* (pedido y confirmación de códigos).
// RESPONSIBILITY: Declarar los cuatro contratos y delegar el pedido y la
// confirmación al service de verify según el kind.
// MAIN OPERATION: requestEmailVerify (+ 3) are ready Hono apps.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { VerifyRequestInput, VerifyConfirmInput } from '../../../modules/auth/contracts/verify.ts';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { limitar } from '../../../modules/auth/services/limites.ts';
import { pedirVerificacion, confirmarVerificacion, type VerifyKind } from '../../../modules/auth/services/verify.ts';
import { defineEndpoint, type Ctx } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * Builds a send-code contract for the given channel path.
 * Every channel shares guards (origin + session + quota) and shape.
 */
const sendContract = (path: string, summary: string): Contract => ({
	path,
	method: 'POST',
	summary,
	tags: ['auth'],
	guards: [exigirOrigen, requerirSesion, limitar('verify')],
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
	guards: [exigirOrigen, requerirSesion, limitar('verify')],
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
 * The endpoint only declares the door; the service owns the code rules.
 */
export const runVerifyRequest = async (ctx: Ctx, kind: VerifyKind): Promise<{ expires_in_secs: number }> => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const secs = await pedirVerificacion(ctx.user.userId, kind, String(ctx.body['value']));
	return { expires_in_secs: secs };
};

/**
 * Shared confirm: checks the code of the given kind against its column.
 * The endpoint only declares the door; the service owns the code rules.
 */
export const runVerifyConfirm = async (
	ctx: Ctx,
	kind: VerifyKind,
	column: 'vemail' | 'vphone'
): Promise<{ verified: boolean }> => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await confirmarVerificacion(ctx.user.userId, kind, column, String(ctx.body['code']));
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
