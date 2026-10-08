// TYPE: Functional
// ROLE: Endpoints /me de credenciales propias (clave, email, teléfono y baja).
// RESPONSIBILITY: Resolver cada cambio con la lógica de account-svc.
// MAIN OPERATION: changePassword, requestEmailChange, changePhone, selfDelete.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { log } from '../../../api/telemetry.ts';
import { and, eq } from 'drizzle-orm';
import { orm } from '../../../db.ts';
import { users } from '../../../schema.ts';
import { enforceOrigin, requireSession, clearSessionCookie, ipOf } from '../../middleware/auth.ts';
import { defineEndpoint, type Ctx } from '../../mount.ts';
import { aliasRedirect } from '../../alias-redirect.ts';
import type { Contract } from '../../contract.ts';
import { ChangePasswordContract, RequestEmailChangeContract, RequestEmailChangeAliasContract, ConfirmEmailChangeContract, ChangePhoneContract, RequestPhoneChangeContract, ConfirmPhoneChangeContract, SelfDeleteContract, ChangePasswordInput, EmailChangeRequestInput, ConfirmEmailChangeInput, ChangePhoneInput, PhoneChangeRequestInput, ConfirmPhoneChangeInput, SelfDeleteInput } from './account-schemas.ts';
import { changePasswordCredential, requestEmailChangeCode, confirmEmailChangeCode, updatePhoneDirect, requestPhoneChangeCode, confirmPhoneChangeCode, deleteOwnAccount } from './account-svc.ts';
export * from './account-schemas.ts';
export * from './account-svc.ts';

/** Pide el código de cambio de email y devuelve su vencimiento. */
export const runEmailChangeRequest = async (ctx: Ctx): Promise<{ expires_in_secs: number }> => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const body = ctx.body as { password: string; email: string };
	const secs = await requestEmailChangeCode(ctx.user.userId, body.password, body.email);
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
	const closed = await changePasswordCredential(ctx.user.userId, ctx.user.familyId, body.actual, body.nueva);
	return { cambiada: true, cerradas: closed };
});

/**
 * Ready Hono app answering POST /me/email/cambiar.
 * Mount it with `app.route('/', requestEmailChange)`.
 */
export const requestEmailChange = defineEndpoint(RequestEmailChangeContract, async (ctx) => runEmailChangeRequest(ctx));

/**
 * Compat alias answering 308 to POST /me/email.
 * Mount it with `app.route('/', requestEmailChangeAlias)`.
 */
export const requestEmailChangeAlias = aliasRedirect(RequestEmailChangeAliasContract, '/me/email/cambiar');

/**
 * Ready Hono app answering POST /me/email/confirmar.
 * Mount it with `app.route('/', confirmEmailChange)`.
 */
export const confirmEmailChange = defineEndpoint(ConfirmEmailChangeContract, async (ctx) => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const email = await confirmEmailChangeCode(ctx.user.userId, String(ctx.body['code']));
	return { email };
});

/**
 * Ready Hono app answering PATCH /me/phone.
 * Mount it with `app.route('/', changePhone)`.
 */
export const changePhone = defineEndpoint(ChangePhoneContract, async (ctx) => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const phone = await updatePhoneDirect(ctx.user.userId, String(ctx.body['phone']));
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
	const secs = await requestPhoneChangeCode(ctx.user.userId, body.password, body.phone);
	return { expires_in_secs: secs };
});

/**
 * Ready Hono app answering POST /me/telefono/confirmar.
 * Mount it with `app.route('/', confirmPhoneChange)`.
 */
export const confirmPhoneChange = defineEndpoint(ConfirmPhoneChangeContract, async (ctx) => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const phone = await confirmPhoneChangeCode(ctx.user.userId, String(ctx.body['code']));
	return { phone };
});

/**
 * Ready Hono app answering DELETE /me.
 * Mount it with `app.route('/', selfDelete)`.
 */
export const selfDelete = defineEndpoint(SelfDeleteContract, async (ctx, c) => {
	// Da de baja la cuenta propia; limpia la cookie porque las sesiones quedan revocadas.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await deleteOwnAccount(ctx.user.userId, String(ctx.body['password']));
	log.info(JSON.stringify({ evento: 'baja voluntaria', userId: ctx.user.userId, ip: ipOf(c) }));
	clearSessionCookie(c);
	return { baja: true, dias_restaurar: 30 };
});

/**
 * Reads my own contact info: email and phone with verification state.
 */
export const ContactInfoContract = {
	path: '/me/contacto',
	method: 'GET',
	summary: 'Read my contact info.',
	tags: ['auth'],
	guards: [enforceOrigin, requireSession],
	I: [],
	O: v.looseObject({
		email: v.string(),
		email_verificado: v.boolean(),
		phone: v.nullable(v.string()),
		phone_verificado: v.boolean()
	}),
	outcomes: { 200: 'Contacto', 401: 'Sin sesión' },
	examples: [
		{
			title: 'contacto propio',
			answers: { email: 'juan@test.com', email_verificado: true, phone: null, phone_verificado: false },
			code: 200
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering GET /me/contacto.
 * Mount it with `app.route('/', contactInfo)`.
 */
export const contactInfo = defineEndpoint(ContactInfoContract, async (ctx) => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const rows = await orm()
		.select({ email: users.email, vemail: users.vemail, phone: users.phone, vphone: users.vphone })
		.from(users)
		.where(eq(users.id, ctx.user.userId))
		.limit(1);
	const row = rows[0];
	if (!row) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return {
		email: row.email,
		email_verificado: row.vemail != null,
		phone: row.phone,
		phone_verificado: row.vphone != null
	};
});

// Cambio de credenciales propias, antes en services/cuenta.ts.
