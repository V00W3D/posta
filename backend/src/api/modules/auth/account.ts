// TYPE: Functional
// ROLE: Endpoints /me de credenciales propias (clave, email, teléfono y baja).
// RESPONSIBILITY: Declarar los siete contratos y resolver cada cambio con la
// lógica de cuenta y baja en este archivo, sin SQL en los handlers.
// MAIN OPERATION: changePassword (+ 6) are ready Hono apps.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { log } from '../../../api/telemetry.ts';
import { and, eq, sql } from 'drizzle-orm';
import { orm } from '../../../db.ts';
import { users } from '../../../schema.ts';
import { PasswordSchema, EmailSchema, PhoneValueSchema } from '../../../contracts/index.ts';
import { enforceOrigin, requireSession, clearSessionCookie, ipOf } from '../../middleware/auth.ts';
import {
	searchCode,
	consume,
	emit,
	revokeAllExcept,
	revokeUser,
	code6,
	mask
} from './common.ts';
import { defineEndpoint, type Ctx } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
// Contratos de credenciales propias, antes en contracts/cuenta.ts.

/** Símbolo exportado `ChangePasswordInput`. */
export const ChangePasswordInput = v.object({
	actual: v.pipe(v.string(), v.minLength(1, 'la clave actual es obligatoria')),
	nueva: PasswordSchema
});

/** Símbolo exportado `EmailChangeRequestInput`. */
export const EmailChangeRequestInput = v.object({
	password: v.pipe(v.string(), v.minLength(1, 'la clave actual es obligatoria')),
	email: EmailSchema
});

/** Símbolo exportado `ConfirmEmailChangeInput`. */
export const ConfirmEmailChangeInput = v.object({
	code: v.pipe(v.string(), v.length(6, 'el código debe medir 6 dígitos'))
});

/** Símbolo exportado `ChangePhoneInput`. */
export const ChangePhoneInput = v.object({
	phone: PhoneValueSchema
});

/** Símbolo exportado `PhoneChangeRequestInput`. */
export const PhoneChangeRequestInput = v.object({
	password: v.pipe(v.string(), v.minLength(1, 'la clave actual es obligatoria')),
	phone: PhoneValueSchema
});

/** Símbolo exportado `ConfirmPhoneChangeInput`. */
export const ConfirmPhoneChangeInput = v.object({
	code: v.pipe(v.string(), v.length(6, 'el código debe medir 6 dígitos'))
});

/** Símbolo exportado `SelfDeleteInput`. */
export const SelfDeleteInput = v.object({
	password: v.pipe(v.string(), v.minLength(1, 'la clave es obligatoria')),
	confirmacion: v.literal('BAJA', 'escribí BAJA para confirmar')
});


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
	guards: [enforceOrigin, requireSession],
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
	ChangePasswordInput,
	v.looseObject({ cambiada: v.boolean(), cerradas: v.number() }),
	'Cambiada'
);

/** Asks to change the email: sends the code to the new address. */
export const RequestEmailChangeContract = accountContract(
	'/me/email/cambiar',
	'POST',
	'Ask to change my email.',
	EmailChangeRequestInput,
	v.looseObject({ expires_in_secs: v.number() }),
	'Código enviado'
);

/** Same email change under the canonical card path. */
export const RequestEmailChangeAliasContract = accountContract(
	'/me/email',
	'POST',
	'Ask to change my email (canonical).',
	EmailChangeRequestInput,
	v.looseObject({ expires_in_secs: v.number() }),
	'Código enviado'
);

/** Confirms the email change with the code; leaves vemail unverified. */
export const ConfirmEmailChangeContract = accountContract(
	'/me/email/confirmar',
	'POST',
	'Confirm my email change.',
	ConfirmEmailChangeInput,
	v.looseObject({ email: v.string() }),
	'Confirmado'
);

/** Changes the phone straight away and clears vphone. */
export const ChangePhoneContract = accountContract(
	'/me/phone',
	'PATCH',
	'Change my phone.',
	ChangePhoneInput,
	v.looseObject({ phone: v.string() }),
	'Cambiado'
);

/** Asks to change the phone: sends the code to the new number. */
export const RequestPhoneChangeContract = accountContract(
	'/me/telefono',
	'POST',
	'Ask to change my phone.',
	PhoneChangeRequestInput,
	v.looseObject({ expires_in_secs: v.number() }),
	'Código enviado'
);

/** Confirms the phone change with the code. */
export const ConfirmPhoneChangeContract = accountContract(
	'/me/telefono/confirmar',
	'POST',
	'Confirm my phone change.',
	ConfirmPhoneChangeInput,
	v.looseObject({ phone: v.string() }),
	'Confirmado'
);

/** Voluntary self-deletion: 30 days to restore, sessions revoked. */
export const SelfDeleteContract = accountContract(
	'/me',
	'DELETE',
	'Delete my own account.',
	SelfDeleteInput,
	v.looseObject({ baja: v.boolean(), dias_restaurar: v.number() }),
	'De baja'
);

/**
 * Shared email-change request: emits the code to the new address.
 * Shared email-change request: emits the code with the account logic below.
 */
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

const EMAIL_CHANGE_SECS = 900;
const PHONE_CHANGE_SECS = 900;

const error400 = (msg: string): HTTPException => {
	return new HTTPException(400, { message: msg });
}

const hashPassword = async (plain: string): Promise<string> => {
	return Bun.password.hash(plain, { algorithm: 'argon2id' });
}

// Cambia la clave: verifica la actual con Argon2 y revoca las otras sesiones.
// Propósito: rotar la credencial sin cerrar la sesión actual.
// Falla si: clave actual incorrecta (400 con campo actual).
/** Símbolo exportado `changePasswordCredential`. */
export const changePasswordCredential = async (
	userId: string,
	currentFamily: string | null,
	currentPassword: string,
	newPassword: string
): Promise<number> => {
	const rows = await orm()
		.select({ passHash: users.passHash })
		.from(users)
		.where(and(eq(users.id, userId), eq(users.deleted, false)))
		.limit(1);
	const found = rows[0];
	const ok = found ? await Bun.password.verify(currentPassword, found.passHash) : false;
	if (!ok) throw new HTTPException(400, { message: 'la clave actual no coincide', cause: { field: 'actual' } });
	await orm().update(users).set({ passHash: await hashPassword(newPassword) }).where(eq(users.id, userId));
	return revokeAllExcept(userId, currentFamily);
}

// Pide el cambio de email: verifica clave, exige unicidad y emite email_change.
// Propósito: atar el email nuevo a un código enviado al destino nuevo.
// Falla si: clave incorrecta (400), email duplicado (409).
/** Verifica la clave actual del usuario (400 con campo password si no coincide). */
/** Símbolo exportado `assertCurrentPassword`. */
const assertCurrentPassword = async (userId: string, password: string): Promise<void> => {
	await assertCurrentPassword(userId, password);
};

/** Símbolo exportado `requestEmailChangeCode`. */
export const requestEmailChangeCode = async (userId: string, password: string, email: string): Promise<number> => {
	const next = email.trim().toLowerCase();
	await assertCurrentPassword(userId, password);
	const clash = await orm()
		.select({ id: users.id })
		.from(users)
		.where(sql`lower(${users.email}) = ${next}`)
		.limit(1);
	if (clash[0] && clash[0].id !== userId)
		throw new HTTPException(409, { message: 'ese email ya está en uso', cause: { field: 'email' } });
	if (clash[0] && clash[0].id === userId)
		throw error400('Datos inválidos: es tu email actual');
	const code = code6();
	await emit({ userId, kind: 'email_change', ttlSecs: EMAIL_CHANGE_SECS, payload: next, code });
	log.info(
		JSON.stringify({ evento: 'código de cambio de email (sin SMTP real)', destino: mask(next), codigo: code })
	);
	return EMAIL_CHANGE_SECS;
}

// Confirma el cambio de email: consume el código, aplica y limpia vemail.
// Propósito: activar el email nuevo como no verificado avisando al anterior.
// Falla si: código inválido/vencido/reusado (400), email tomado en carrera (409).
/** Símbolo exportado `confirmEmailChangeCode`. */
export const confirmEmailChangeCode = async (userId: string, code: string): Promise<string> => {
	let row;
	try {
		row = await searchCode(userId, 'email_change', code);
	} catch (e) {
		if (e instanceof HTTPException && (e.status === 401 || e.status === 429)) {
			if (e.status === 429) throw e;
			throw error400('Datos inválidos: código inválido o vencido');
		}
		throw e;
	}
	const next = (row.payload ?? '').trim().toLowerCase();
	if (!next) throw error400('Datos inválidos: el pedido no trae email nuevo');
	const previous = await orm().select({ email: users.email }).from(users).where(eq(users.id, userId)).limit(1);
	const previousEmail = previous[0]?.email ?? '';
	try {
		await consume(row.id);
	} catch (e) {
		if (e instanceof HTTPException && e.status === 401) throw error400('Datos inválidos: código inválido o vencido');
		throw e;
	}
	try {
		await orm().update(users).set({ email: next, vemail: null }).where(eq(users.id, userId));
	} catch {
		throw new HTTPException(409, { message: 'ese email ya está en uso', cause: { field: 'email' } });
	}
	log.info(JSON.stringify({ evento: 'email cambiado, avisar al anterior (sin SMTP real)', destino: mask(previousEmail) }));
	return next;
}

// Cambia el teléfono y lo deja sin verificar.
// Propósito: actualizar el contacto; la verificación se hace en /verify.
// Falla si: usuario inexistente (400).
/** Símbolo exportado `updatePhoneDirect`. */
export const updatePhoneDirect = async (userId: string, phone: string): Promise<string> => {
	const phoneNumber = phone.trim();
	const rows = await orm().select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1);
	if (!rows[0]) throw error400('Datos inválidos: usuario inexistente');
	await orm().update(users).set({ phone: phoneNumber, vphone: null }).where(eq(users.id, userId));
	return phoneNumber;
}

// Pide el cambio de teléfono: verifica clave y emite phone_change al número nuevo.
// Propósito: atar el teléfono nuevo a un código sin tocar el anterior hasta confirmar.
// Falla si: clave incorrecta (400 con campo password), teléfono duplicado (409).
/** Símbolo exportado `requestPhoneChangeCode`. */
export const requestPhoneChangeCode = async (userId: string, password: string, phone: string): Promise<number> => {
	const next = phone.trim();
	await assertCurrentPassword(userId, password);
	const clash = await orm().select({ id: users.id }).from(users).where(eq(users.phone, next)).limit(1);
	if (clash[0] && clash[0].id !== userId)
		throw new HTTPException(409, { message: 'ese teléfono ya está en uso', cause: { field: 'phone' } });
	if (clash[0] && clash[0].id === userId)
		throw error400('Datos inválidos: es tu teléfono actual');
	const code = code6();
	await emit({ userId, kind: 'phone_change', ttlSecs: PHONE_CHANGE_SECS, payload: next, code });
	log.info(
		JSON.stringify({ evento: 'código de cambio de teléfono (sin SMS real)', destino: mask(next), codigo: code })
	);
	return PHONE_CHANGE_SECS;
}

// Confirma el cambio de teléfono: consume el código y aplica el nuevo sin verificar.
// Propósito: el anterior sigue vigente hasta que el código del nuevo se confirma.
// Falla si: código inválido/vencido/reusado (400), teléfono tomado en carrera (409).
/** Símbolo exportado `confirmPhoneChangeCode`. */
export const confirmPhoneChangeCode = async (userId: string, code: string): Promise<string> => {
	let row;
	try {
		row = await searchCode(userId, 'phone_change', code);
	} catch (e) {
		if (e instanceof HTTPException && (e.status === 401 || e.status === 429)) {
			if (e.status === 429) throw e;
			throw error400('Datos inválidos: código inválido o vencido');
		}
		throw e;
	}
	const next = (row.payload ?? '').trim();
	if (!next) throw error400('Datos inválidos: el pedido no trae teléfono nuevo');
	try {
		await consume(row.id);
	} catch (e) {
		if (e instanceof HTTPException && e.status === 401) throw error400('Datos inválidos: código inválido o vencido');
		throw e;
	}
	try {
		await orm().update(users).set({ phone: next, vphone: null }).where(eq(users.id, userId));
	} catch {
		throw new HTTPException(409, { message: 'ese teléfono ya está en uso', cause: { field: 'phone' } });
	}
	return next;
}

// Baja voluntaria propia, antes en services/baja.ts.

// Da de baja la cuenta propia: verifica la clave con Argon2, marca
// deleted+baja_motivo='voluntaria' y revoca todas las sesiones.
// Falla si: clave incorrecta (400 con campo password), cuenta ya dada de baja (404).
// NOTA: pasado el plazo la purga la hace purgarCuentas (api/jobs/tasks.ts,
// INFRA-05, cada 24h): borra el usuario. Acá no se borra
// nada, la fila queda para auditoría.
/** Símbolo exportado `deleteOwnAccount`. */
export const deleteOwnAccount = async (userId: string, password: string): Promise<void> => {
	const rows = await orm()
		.select({ passHash: users.passHash })
		.from(users)
		.where(and(eq(users.id, userId), eq(users.deleted, false)))
		.limit(1);
	const found = rows[0];
	const ok = found ? await Bun.password.verify(password, found.passHash) : false;
	if (!ok) throw new HTTPException(400, { message: 'la clave no coincide', cause: { field: 'password' } });
	await orm().transaction(async (t) => {
		const returned = await t
			.update(users)
			.set({ deleted: true, deletedAt: sql`now()`, deactivationReason: 'voluntaria' })
			.where(and(eq(users.id, userId), eq(users.deleted, false)))
			.returning({ id: users.id });
		if (returned.length === 0) throw new HTTPException(404, { message: 'No encontrado' });
	});
	await revokeUser(userId, 'session');
}
