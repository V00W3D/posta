// TYPE: Functional
// ROLE: Endpoints /me de credenciales propias (clave, email, teléfono y baja).
// RESPONSIBILITY: Declarar los siete contratos y delegar cada cambio al
// service de cuenta o de baja sin SQL propio.
// MAIN OPERATION: changePassword (+ 6) are ready Hono apps.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import {
	PasswordCambiarInput,
	EmailCambiarInput,
	EmailConfirmarInput,
	TelefonoCambiarInput,
	TelefonoPedirInput,
	TelefonoConfirmarInput,
	BajaPropiaInput
} from '../../../modules/auth/contracts/cuenta.ts';
import { exigirOrigen, requerirSesion, clearSessionCookie, ipDe } from '../../../modules/auth/guard.ts';
import {
	cambiarPassword,
	pedirCambioEmail,
	confirmarCambioEmail,
	cambiarTelefono,
	pedirCambioTelefono,
	confirmarCambioTelefono
} from '../../../modules/auth/services/cuenta.ts';
import { log } from '../../../config/logger.ts';
import { darDeBajaPropia } from '../../../modules/auth/services/baja.ts';
import { defineEndpoint, type Ctx } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * Builds a session-write contract (origin + session, no quota).
 * Every account endpoint shares guards; only path, body and answers change.
 */
const accountContract = (
	path: string,
	method: 'POST' | 'PATCH' | 'DELETE',
	summary: string,
	schema: v.GenericSchema,
	answers: v.GenericSchema,
	okMessage: string
): Contract => ({
	path,
	method,
	summary,
	tags: ['auth'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'body', schema }],
	O: answers,
	outcomes: { 200: okMessage, 400: 'Datos inválidos', 401: 'Sin sesión', 409: 'En uso', 429: 'Demasiados intentos' },
	examples: [{ title: 'cambio propio', answers: {}, code: 200 }]
});

/** Changes the password checking the current one; keeps the current session. */
export const ChangePasswordContract = accountContract(
	'/me/password',
	'PATCH',
	'Change my password.',
	PasswordCambiarInput,
	v.looseObject({ cambiada: v.boolean(), cerradas: v.number() }),
	'Cambiada'
);

/** Asks to change the email: sends the code to the new address. */
export const RequestEmailChangeContract = accountContract(
	'/me/email/cambiar',
	'POST',
	'Ask to change my email.',
	EmailCambiarInput,
	v.looseObject({ expires_in_secs: v.number() }),
	'Código enviado'
);

/** Same email change under the canonical card path. */
export const RequestEmailChangeAliasContract = accountContract(
	'/me/email',
	'POST',
	'Ask to change my email (canonical).',
	EmailCambiarInput,
	v.looseObject({ expires_in_secs: v.number() }),
	'Código enviado'
);

/** Confirms the email change with the code; leaves vemail unverified. */
export const ConfirmEmailChangeContract = accountContract(
	'/me/email/confirmar',
	'POST',
	'Confirm my email change.',
	EmailConfirmarInput,
	v.looseObject({ email: v.string() }),
	'Confirmado'
);

/** Changes the phone straight away and clears vphone. */
export const ChangePhoneContract = accountContract(
	'/me/phone',
	'PATCH',
	'Change my phone.',
	TelefonoCambiarInput,
	v.looseObject({ phone: v.string() }),
	'Cambiado'
);

/** Asks to change the phone: sends the code to the new number. */
export const RequestPhoneChangeContract = accountContract(
	'/me/telefono',
	'POST',
	'Ask to change my phone.',
	TelefonoPedirInput,
	v.looseObject({ expires_in_secs: v.number() }),
	'Código enviado'
);

/** Confirms the phone change with the code. */
export const ConfirmPhoneChangeContract = accountContract(
	'/me/telefono/confirmar',
	'POST',
	'Confirm my phone change.',
	TelefonoConfirmarInput,
	v.looseObject({ phone: v.string() }),
	'Confirmado'
);

/** Voluntary self-deletion: 30 days to restore, sessions revoked. */
export const SelfDeleteContract = accountContract(
	'/me',
	'DELETE',
	'Delete my own account.',
	BajaPropiaInput,
	v.looseObject({ baja: v.boolean(), dias_restaurar: v.number() }),
	'De baja'
);

/**
 * Shared email-change request: emits the code to the new address.
 * The endpoint only declares the door; the service owns the email rules.
 */
export const runEmailChangeRequest = async (ctx: Ctx): Promise<{ expires_in_secs: number }> => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const body = ctx.body as { password: string; email: string };
	const secs = await pedirCambioEmail(ctx.user.userId, body.password, body.email);
	return { expires_in_secs: secs };
};

/**
 * Ready Hono app answering PATCH /me/password.
 * Mount it with `app.route('/', changePassword)`.
 */
export const changePassword = defineEndpoint(ChangePasswordContract, async (ctx) => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const body = ctx.body as { actual: string; nueva: string };
	const closed = await cambiarPassword(ctx.user.userId, ctx.user.familyId, body.actual, body.nueva);
	return { cambiada: true, cerradas: closed };
});

/**
 * Ready Hono app answering POST /me/email/cambiar.
 * Mount it with `app.route('/', requestEmailChange)`.
 */
export const requestEmailChange = defineEndpoint(RequestEmailChangeContract, async (ctx) => runEmailChangeRequest(ctx));

/**
 * Ready Hono app answering POST /me/email.
 * Mount it with `app.route('/', requestEmailChangeAlias)`.
 */
export const requestEmailChangeAlias = defineEndpoint(RequestEmailChangeAliasContract, async (ctx) =>
	runEmailChangeRequest(ctx)
);

/**
 * Ready Hono app answering POST /me/email/confirmar.
 * Mount it with `app.route('/', confirmEmailChange)`.
 */
export const confirmEmailChange = defineEndpoint(ConfirmEmailChangeContract, async (ctx) => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const email = await confirmarCambioEmail(ctx.user.userId, String(ctx.body['code']));
	return { email };
});

/**
 * Ready Hono app answering PATCH /me/phone.
 * Mount it with `app.route('/', changePhone)`.
 */
export const changePhone = defineEndpoint(ChangePhoneContract, async (ctx) => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const phone = await cambiarTelefono(ctx.user.userId, String(ctx.body['phone']));
	return { phone };
});

/**
 * Ready Hono app answering POST /me/telefono.
 * Mount it with `app.route('/', requestPhoneChange)`.
 */
export const requestPhoneChange = defineEndpoint(RequestPhoneChangeContract, async (ctx) => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const body = ctx.body as { password: string; phone: string };
	const secs = await pedirCambioTelefono(ctx.user.userId, body.password, body.phone);
	return { expires_in_secs: secs };
});

/**
 * Ready Hono app answering POST /me/telefono/confirmar.
 * Mount it with `app.route('/', confirmPhoneChange)`.
 */
export const confirmPhoneChange = defineEndpoint(ConfirmPhoneChangeContract, async (ctx) => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const phone = await confirmarCambioTelefono(ctx.user.userId, String(ctx.body['code']));
	return { phone };
});

/**
 * Ready Hono app answering DELETE /me.
 * Mount it with `app.route('/', selfDelete)`.
 */
export const selfDelete = defineEndpoint(SelfDeleteContract, async (ctx, c) => {
	// Da de baja la cuenta propia; limpia la cookie porque las sesiones quedan revocadas.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await darDeBajaPropia(ctx.user.userId, String(ctx.body['password']));
	log.info(JSON.stringify({ evento: 'baja voluntaria', userId: ctx.user.userId, ip: ipDe(c) }));
	clearSessionCookie(c);
	return { baja: true, dias_restaurar: 30 };
});
