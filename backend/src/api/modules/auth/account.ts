// TYPE: Functional
// ROLE: Endpoints /me de credenciales propias.
import { log } from '../../../api/telemetry.ts';
import { orm } from '../../../db.ts';
import { users } from '../../../schema/auth.ts';
import { Contract } from '../../contract.ts';
import { clearSessionCookie, enforceOrigin, ipOf, requireSession } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import { ChangePasswordContract, SelfDeleteContract, UpdateContactContract } from './account-schemas.ts';
import { changePasswordCredential, deleteOwnAccount, requestEmailChangeCode, requestPhoneChangeCode } from './account-svc.ts';
import { and, eq } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── account.ts:  Endpoints /me de credenciales propias (clave, email, teléfono y baja). ──
/**
 * Ready Hono app answering PATCH /me/contrasena.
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
 * Ready Hono app answering PATCH /me/contacto.
 * Mount it with `app.route('/', updateContact)`.
 */
export const updateContact = defineEndpoint(UpdateContactContract, async (ctx) => {
	// Cambia email y/o teléfono con la clave actual; cada cambio dispara su código y queda sin verificar.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const body = ctx.body as { password: string; email?: string; phone?: string };
	if (!body.email && !body.phone)
		throw new HTTPException(400, { message: 'Datos inválidos: pasá email o teléfono' });
	let secs = 0;
	if (body.email) secs = await requestEmailChangeCode(ctx.user.userId, body.password, body.email);
	if (body.phone) secs = await requestPhoneChangeCode(ctx.user.userId, body.password, body.phone);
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
		phone_verificado: row.vphone != null,
		expires_in_secs: secs
	};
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
	outcomes: { 200: 'Contacto' },
	examples: [
		{
			title: 'contacto propio',
			answers: { email: 'juan@test.com', email_verificado: true, phone: null, phone_verificado: false },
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
