// TYPE: Functional
// ROLE: Endpoints /me de credenciales propias.
import { log } from '../../../api/telemetry.ts';
import { orm } from '../../../db.ts';
import { users } from '../../../schema/auth.ts';
import { Contract } from '../../contract.ts';
import { clearSessionCookie, enforceOrigin, ipOf, requireSession } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import { ChangePasswordContract, SelfDeleteContract, UpdateContactContract } from './account-schemas.ts';
import { changePasswordCredential, deleteOwnAccount, requestEmailChangeCode } from './account-svc.ts';
import { and, eq } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── account.ts:  Endpoints /me de credenciales propias (clave, email y baja). ──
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

// Lectura del contacto con su estado de verificación: la comparten la consulta
// (GET /me/contacto) y la actualización (PATCH /me/contacto), que además
// informa cuántos segundos vale el código recién enviado.
const leerContacto = async (userId: string, expiresInSecs?: number) => {
	const rows = await orm()
		.select({ email: users.email, vemail: users.vemail })
		.from(users)
		.where(eq(users.id, userId))
		.limit(1);
	const row = rows[0];
	if (!row) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return {
		email: row.email,
		email_verificado: row.vemail != null,
		...(expiresInSecs === undefined ? {} : { expires_in_secs: expiresInSecs })
	};
};

/**
 * Ready Hono app answering PATCH /me/contacto.
 * Mount it with `app.route('/', updateContact)`.
 */
export const updateContact = defineEndpoint(UpdateContactContract, async (ctx) => {
	// Cambia el email con la clave actual; el cambio dispara su código y queda sin verificar.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const body = ctx.body as { password: string; email?: string };
	if (!body.email)
		throw new HTTPException(400, { message: 'Datos inválidos: pasá el email' });
	let secs = 0;
	if (body.email) secs = await requestEmailChangeCode(ctx.user.userId, body.password, body.email);
	return leerContacto(ctx.user.userId, secs);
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
 * Reads my own contact info: email with its verification state.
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
	}),
	outcomes: { 200: 'Contacto' },
	examples: [
		{
			title: 'contacto propio',
			answers: { email: 'juan@test.com', email_verificado: true, expires_in_secs: 900 },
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
	return leerContacto(ctx.user.userId);
});

// Cambio de credenciales propias, antes en services/cuenta.ts.
