// TYPE: Functional
// ROLE: Endpoints de recupero (pedido y reseteo, canónicos y alias).
// RESPONSIBILITY: Declarar los cuatro contratos y delegar el pedido y el
// reseteo al service de recovery sin oráculo.
// MAIN OPERATION: requestRecovery (+ 3) are ready Hono apps.

import * as v from 'valibot';
import { RecoveryRequestInput, RecoveryResetInput } from '../../../modules/auth/contracts/recovery.ts';
import { exigirOrigen, ipDe } from '../../../modules/auth/guard.ts';
import { limitar } from '../../../modules/auth/services/limites.ts';
import { pedirRecovery, resetearRecovery } from '../../../modules/auth/services/recovery.ts';
import { defineEndpoint, type Ctx } from '../../mount.ts';
import type { Context } from 'hono';
import type { Contract } from '../../contract.ts';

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
 * The endpoint only declares the door; the service owns the no-oracle rule.
 */
export const runRecoveryRequest = async (ctx: Ctx, c: Context): Promise<{ expires_in_secs: number }> => {
	const secs = await pedirRecovery(String(ctx.body['email']), ipDe(c));
	return { expires_in_secs: secs };
};

/**
 * Shared reset: swaps the password with the token, closing sessions.
 * The endpoint only declares the door; the service owns the reset rules.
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
