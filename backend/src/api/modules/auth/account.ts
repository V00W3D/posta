// TYPE: Functional
// ROLE: Own account: credentials, codes, recovery and second factor.
// RESPONSIBILITY: Account endpoints, credential logic, verify, recovery and TOTP.
// DEFINES: ver marcadores por bloque.
import { LEGAL_VERSION } from '../../../api/modules/legales/index.ts';
import { log } from '../../../api/telemetry.ts';
import { EmailSchema, PasswordSchema, PhoneValueSchema } from '../../../contracts/index.ts';
import { orm } from '../../../db.ts';
import { roles, tokens, users } from '../../../schema/auth.ts';
import { msOf, nowMs } from '../../../time.ts';
import { Contract } from '../../contract.ts';
import { clearSessionCookie, enforceOrigin, ipOf, requireSession, setSessionCookie } from '../../middleware/auth.ts';
import { clearAsync, limit, recordAsync } from '../../middleware/limits.ts';
import { defineEndpoint, type Ctx } from '../../mount.ts';
import { notify } from '../../notify/channel.ts';
import { SESSION_DAYS, SESSION_HOURS, checkCredentials, revokeAllExcept } from './session.ts';
import { code6, consume, emit, mask, revokeUser, searchCode, searchLong, type TokenKind } from './session.ts';
import { and, desc, eq, gt, isNull, sql } from 'drizzle-orm';
import { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import * as v from 'valibot';

const str = (min: number, max: number, msg: string) =>
	v.pipe(v.string(), v.minLength(min, msg), v.maxLength(max, msg));


// ── account-schemas.ts:  Contratos de credenciales propias. ──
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
	outcomes: { 200: okMessage, 409: 'En uso' },
	examples: [{ title: 'cambio propio', answers: {} }]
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


// ── account-svc.ts:  Lógica de cuenta (códigos, credenciales, baja). ──
/** Símbolo exportado `EMAIL_CHANGE_SECS`. */
export const EMAIL_CHANGE_SECS = 900;
/** Símbolo exportado `PHONE_CHANGE_SECS`. */
export const PHONE_CHANGE_SECS = 900;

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
	const rows = await orm()
		.select({ passHash: users.passHash })
		.from(users)
		.where(and(eq(users.id, userId), eq(users.deleted, false)))
		.limit(1);
	const found = rows[0];
	const ok = found ? await Bun.password.verify(password, found.passHash) : false;
	if (!ok) throw new HTTPException(400, { message: 'la clave actual no coincide', cause: { field: 'password' } });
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


// ── account.ts:  Endpoints /me de credenciales propias (clave, email, teléfono y baja). ──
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


// ── verify.ts:  Endpoints POST /auth/verify/* (pedido y confirmación de códigos). ──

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
	outcomes: { 200: 'Código enviado' },
	examples: [{ title: 'pide código', sends: { value: 'j@x.com' }, answers: { expires_in_secs: 900 } }]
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
	},
	examples: [{ title: 'confirma código', sends: { code: '123456' }, answers: { verified: true } }]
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
			message: 'Cupo agotado',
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


// ── recovery.ts:  Endpoints de recupero (pedido y reseteo). ──


/** Símbolo exportado `RecoveryRequestInput`. */
export const RecoveryRequestInput = v.object({
	email: EmailSchema
});

/** Símbolo exportado `RecoveryResetInput`. */
export const RecoveryResetInput = v.object({
	token: str(1, 128, 'el token no puede estar vacío'),
	new_password: PasswordSchema,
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
	guards: [enforceOrigin, limit('recovery')],
	I: [{ from: 'body', schema: RecoveryRequestInput }],
	O: v.looseObject({ expires_in_secs: v.number() }),
	outcomes: { 200: 'Pedido tomado' },
	examples: [
		{
			title: 'pide recupero',
			sends: { email: 'j@x.com' },
			answers: { expires_in_secs: 900 },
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
	guards: [enforceOrigin, limit('recovery')],
	I: [{ from: 'body', schema: RecoveryResetInput }],
	O: v.looseObject({ reset: v.boolean() }),
	outcomes: { 200: 'Clave nueva' },
	examples: [
		{
			title: 'resetea clave',
			sends: { token: 'abc', new_password: 'nueva12345' },
			answers: { reset: true },
		}
	]
});

/** Recovery request: asks for the reset email. */
export const RequestAccountRecoveryContract = requestContract('/account-recovery', 'Request a password recovery email.');
/** Recovery reset: sets the new password with the token. */
export const ResetAccountRecoveryContract = resetContract('/account-recovery/reset', 'Reset the password with a recovery token.')

/**
 * Shared request: asks the service without revealing if the email exists.
 * Shared request: asks for recovery with the no-oracle logic below.
 */
export const runRecoveryRequest = async (ctx: Ctx, c: Context): Promise<{ expires_in_secs: number }> => {
	const secs = await requestRecoveryService(String(ctx.body['email']), ipOf(c));
	return { expires_in_secs: secs };
};

/**
 * Shared reset: swaps the password with the token, closing sessions.
 * Shared reset: swaps the password with the reset logic below.
 */
export const runRecoveryReset = async (ctx: Ctx): Promise<{ reset: boolean }> => {
	const body = ctx.body as { token: string; new_password: string; cerrar_sesiones?: boolean };
	await resetRecoveryService(body.token, body.new_password, body.cerrar_sesiones ?? true);
	return { reset: true };
};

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

// Recovery de clave, antes en services/recovery.ts.

// Hashea una clave con Argon2id (Bun nativo).


/** Símbolo exportado `RECOVERY_SECS`. */
export const RECOVERY_SECS = 3600;

// Error único del reset: 400 con el mismo mensaje para token inválido,
// vencido o reutilizado (sin oráculo; distinto del 401 de sesión).
// Mensaje canónico de la card AUTH-11: «Este enlace ya no sirve».
const invalidReset = (): HTTPException => {
	return new HTTPException(400, { message: 'Este enlace ya no sirve' });
}

// Trabajo ficticio para igualar el tiempo cuando el email no existe:
// mismo hash + demora base que también paga el camino feliz, para que
// medir la respuesta no revele si la cuenta existe.
const equalizeTiming = async (): Promise<void> => {
	createHash('sha256').update(randomBytes(32)).digest('hex');
	await Bun.sleep(120);
}

// Recovery: siempre 200 sin oráculo (429 con 5 pedidos/email/15min).
// El enlace viaja por la interfaz Canal (log en dev/test, smtp/sms por entorno).
/** Símbolo exportado `requestRecoveryService`. */
export const requestRecoveryService = async (email: string, ip: string): Promise<number> => {
	const mail = email.trim().toLowerCase();
	const espera = await recordAsync('recovery', mail);
	if (espera != null)
		throw new HTTPException(429, {
			message: 'Cupo agotado',
			cause: { retryAfterSecs: espera }
		});
	const rows = await orm()
		.select({ id: users.id })
		.from(users)
		.where(and(eq(users.email, mail), eq(users.deleted, false)))
		.limit(1);
	const found = rows[0];
	if (found) {
		const issued = await emit({
			userId: found.id,
			kind: 'recovery',
			ttlSecs: RECOVERY_SECS,
			payload: mail,
			ip
		});
		await equalizeTiming();
		void notify({
			to: mail,
			template: 'recovery',
			data: { enlace: `/account-recovery/reset?token=${issued.raw}` }
		});
	} else {
		await equalizeTiming();
	}
	log.info(JSON.stringify({ evento: 'pedido de recovery', ...{ ip } }));
	return RECOVERY_SECS;
}

// Resetea la clave con el token (un solo uso). Revoca todas las sesiones
// solo si se pidió (closeSessions, por defecto true: la casilla del
// formulario viene tildada). La clave se valida en el contrato.
/** Símbolo exportado `resetRecoveryService`. */
export const resetRecoveryService = async (
	token: string,
	newPassword: string,
	closeSessions = true
): Promise<void> => {
	let row;
	try {
		row = await searchLong(token);
	} catch (e) {
		if (e instanceof HTTPException && e.status === 401) throw invalidReset();
		throw e;
	}
	if (row.kind !== 'recovery') throw invalidReset();
	try {
		await consume(row.id);
	} catch (e) {
		if (e instanceof HTTPException && e.status === 401) throw invalidReset();
		throw e;
	}
	const passHash = await hashPassword(newPassword);
	// El éxito prueba la titularidad del email: el cupo se libera igual
	// que en verify/login (antes nunca se limpiaba y la ventana quedaba consumida).
	if (row.payload) await clearAsync('recovery', row.payload);
	await orm().update(users).set({ passHash }).where(eq(users.id, row.userId));
	if (closeSessions) await revokeUser(row.userId, 'session');
	log.info(JSON.stringify({ evento: 'clave reseteada por recovery', ...{ userId: row.userId } }));
}


// ── two-factor.ts:  Segundo factor TOTP de auth (2FA-01) ──
const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const challenges = new Map<string, { userId: string; vence: number }>();

/** Desafío nuevo para la cuenta (lo usa el login con TOTP activo). */
/** Desafío nuevo de un solo uso para la cuenta (vive 5 minutos en memoria). */
export const createChallenge = (userId: string): string => {
	const ahora = Date.now();
	if (challenges.size > 1000)
		for (const [id, ch] of challenges) if (ch.vence <= ahora) challenges.delete(id);
	const id = randomUUID();
	challenges.set(id, { userId, vence: ahora + CHALLENGE_TTL_MS });
	return id;
};

const takeChallenge = (id: string): string | null => {
	const ch = challenges.get(id);
	if (!ch) return null;
	challenges.delete(id);
	return ch.vence > Date.now() ? ch.userId : null;
};

const codeSchema = v.pipe(v.string(), v.regex(/^\d{6}$/, 'el código debe medir 6 dígitos'));

/** Contrato GET /auth/2fa/estado: dice si el TOTP está activo. */
export const TwoFactorStatusContract = {
	path: '/auth/2fa/estado',
	method: 'GET',
	summary: 'Whether TOTP is enabled for the current user.',
	tags: ['auth'],
	guards: [requireSession],
	I: [],
	O: v.looseObject({ activo: v.boolean() }),
	outcomes: { 200: 'Estado del segundo factor' },
	examples: [{ title: 'estado', answers: { activo: false } }]
} satisfies Contract;

/** Símbolo exportado `twoFactorStatus`. */
export const twoFactorStatus = defineEndpoint(TwoFactorStatusContract, async (ctx) => {
	const rows = await orm()
		.select({ activo: users.totpActivo })
		.from(users)
		.where(and(eq(users.id, ctx.user!.userId), eq(users.deleted, false)))
		.limit(1);
	return { activo: rows[0]?.activo ?? false };
});

/** Contrato POST /auth/2fa/setup: genera el secreto (se muestra una vez). */
export const SetupTwoFactorContract = {
	path: '/auth/2fa/setup',
	method: 'POST',
	summary: 'Start TOTP setup for the current user.',
	tags: ['auth'],
	idempotent: false,
	guards: [requireSession, enforceOrigin],
	I: [],
	O: v.looseObject({ secreto: v.string(), url: v.string() }),
	outcomes: { 200: 'Secreto generado', 400: 'Ya está activo' },
	examples: [{ title: 'alta', answers: { secreto: 'JBSWY3DPEHPK3PXP', url: 'otpauth://totp/Posta:juan?...' } }]
} satisfies Contract;

/** Símbolo exportado `setupTwoFactor`. */
export const setupTwoFactor = defineEndpoint(SetupTwoFactorContract, async (ctx) => {
	const rows = await orm()
		.select({ totpActivo: users.totpActivo, username: users.username })
		.from(users)
		.where(and(eq(users.id, ctx.user!.userId), eq(users.deleted, false)))
		.limit(1);
	if (!rows[0]) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	if (rows[0].totpActivo)
		throw new HTTPException(400, { message: 'Datos inválidos: el segundo factor ya está activo' });
	const secret = makeSecret();
	await orm().update(users).set({ totpSecreto: secret }).where(eq(users.id, ctx.user!.userId));
	return { secreto: secret, url: otpauthUrl(secret, rows[0].username) };
});

/** Contrato POST /auth/2fa/enable: activa el TOTP con un código válido. */
export const EnableTwoFactorContract = {
	path: '/auth/2fa/enable',
	method: 'POST',
	summary: 'Enable TOTP after proving a valid code.',
	tags: ['auth'],
	idempotent: false,
	guards: [requireSession, enforceOrigin],
	I: [{ from: 'body', schema: v.object({ codigo: codeSchema }) }],
	O: v.looseObject({ activo: v.boolean() }),
	outcomes: { 200: 'Segundo factor activo', 400: 'Código inválido o sin setup' },
	examples: [{ title: 'activar', sends: { codigo: '123456' }, answers: { activo: true } }]
} satisfies Contract;

/** Símbolo exportado `enableTwoFactor`. */
export const enableTwoFactor = defineEndpoint(EnableTwoFactorContract, async (ctx) => {
	const body = ctx.body as { codigo: string };
	const rows = await orm()
		.select({ secreto: users.totpSecreto, activo: users.totpActivo })
		.from(users)
		.where(and(eq(users.id, ctx.user!.userId), eq(users.deleted, false)))
		.limit(1);
	if (!rows[0]?.secreto || rows[0].activo)
		throw new HTTPException(400, { message: 'Datos inválidos: primero generá el secreto' });
	if (!verifyCode(rows[0].secreto, body.codigo)) {
		log.info(JSON.stringify({ evento: '2fa código inválido', ...{ userId: ctx.user!.userId } }));
		throw new HTTPException(400, { message: 'Datos inválidos: código incorrecto' });
	}
	await orm()
		.update(users)
		.set({ totpActivo: true })
		.where(eq(users.id, ctx.user!.userId));
	log.info(JSON.stringify({ evento: '2fa activado', ...{ userId: ctx.user!.userId } }));
	return { activo: true };
});

/** Contrato POST /auth/2fa/disable: apaga el TOTP con la clave. */
export const DisableTwoFactorContract = {
	path: '/auth/2fa/disable',
	method: 'POST',
	summary: 'Disable TOTP after proving the password.',
	tags: ['auth'],
	idempotent: false,
	guards: [requireSession, enforceOrigin],
	I: [
		{
			from: 'body',
			schema: v.object({ clave: v.pipe(v.string(), v.minLength(1, 'la clave no puede estar vacía')) })
		}
	],
	O: v.looseObject({ activo: v.boolean() }),
	outcomes: { 200: 'Segundo factor apagado', 401: 'Clave inválida' },
	examples: [{ title: 'apagar', sends: { clave: 'secreta123' }, answers: { activo: false } }]
} satisfies Contract;

/** Símbolo exportado `disableTwoFactor`. */
export const disableTwoFactor = defineEndpoint(DisableTwoFactorContract, async (ctx, c) => {
	const body = ctx.body as { clave: string };
	const who = await orm()
		.select({ username: users.username })
		.from(users)
		.where(and(eq(users.id, ctx.user!.userId), eq(users.deleted, false)))
		.limit(1);
	if (!who[0]) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await checkCredentials(who[0].username, body.clave, ipOf(c));
	await orm()
		.update(users)
		.set({ totpActivo: false, totpSecreto: null })
		.where(eq(users.id, ctx.user!.userId));
	log.info(JSON.stringify({ evento: '2fa desactivado', ...{ userId: ctx.user!.userId } }));
	return { activo: false };
});

/** Contrato POST /auth/2fa/desafio: cierra el login con desafío + código. */
export const ConfirmChallengeContract = {
	path: '/auth/2fa/desafio',
	method: 'POST',
	summary: 'Finish a TOTP login with the pending challenge and code.',
	tags: ['auth'],
	idempotent: false,
	guards: [enforceOrigin, limit('login')],
	I: [
		{
			from: 'body',
			schema: v.object({
				desafio: v.pipe(v.string(), v.minLength(1)),
				codigo: codeSchema,
				recordarme: v.optional(v.boolean(), false)
			})
		}
	],
	O: v.looseObject({ user_id: v.string(), username: v.string() }),
	outcomes: { 200: 'Sesión abierta', 400: 'Desafío vencido', 401: 'Código inválido' },
	opaque: true,
	examples: [
		{
			title: 'desafío totp',
			sends: { desafio: '3f2a...', codigo: '123456' },
			answers: { user_id: '0f3b2a1e-...', username: 'juan' }
		}
	]
} satisfies Contract;

/** Símbolo exportado `confirmChallenge`. */
export const confirmChallenge = defineEndpoint(ConfirmChallengeContract, async (ctx, c) => {
	const body = ctx.body as { desafio: string; codigo: string; recordarme?: boolean };
	const userId = takeChallenge(body.desafio);
	if (!userId) throw new HTTPException(400, { message: 'Datos inválidos: desafío vencido o usado' });
	const rows = await orm()
		.select({
			username: users.username,
			accountType: users.accountType,
			rol: roles.name,
			vemail: users.vemail,
			terminosVersion: users.termsVersion,
			secreto: users.totpSecreto,
			activo: users.totpActivo
		})
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(and(eq(users.id, userId), eq(users.deleted, false)))
		.limit(1);
	const found = rows[0];
	if (!found?.secreto || !found.activo || !verifyCode(found.secreto, body.codigo)) {
		log.info(JSON.stringify({ evento: '2fa desafío fallido', ...{ userId } }));
		throw new HTTPException(401, { message: 'Credenciales inválidas' });
	}
	const ua = (c.req.header('user-agent') ?? '').trim() || 'unknown';
	const remember = body.recordarme ?? false;
	const issued = await emit({
		userId,
		kind: 'session',
		ttlSecs: remember ? SESSION_DAYS * 24 * 60 * 60 : SESSION_HOURS * 60 * 60,
		ip: ipOf(c),
		userAgent: ua,
		persistente: remember
	});
	log.info(JSON.stringify({ evento: 'sesión abierta con 2fa', ...{ userId } }));
	setSessionCookie(c, issued.raw, remember);
	return {
		user_id: userId,
		username: found.username,
		tipo_cuenta: found.accountType,
		rol: found.rol,
		email_verificado: found.vemail != null,
		terminos_aceptados: found.terminosVersion === LEGAL_VERSION,
		terminos_version: LEGAL_VERSION
	};
});


// ── totp.ts:  TOTP para segundo factor (2FA-01) ──
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

const encodeBase32 = (bytes: Buffer): string => {
	let bits = 0;
	let value = 0;
	let out = '';
	for (const b of bytes) {
		value = (value << 8) | b;
		bits += 8;
		while (bits >= 5) {
			out += BASE32[(value >>> (bits - 5)) & 31];
			bits -= 5;
		}
	}
	if (bits > 0) out += BASE32[(value << (5 - bits)) & 31];
	return out;
};

const decodeBase32 = (text: string): Buffer => {
	const clean = text.trim().replace(/=+$/, '').toUpperCase();
	let bits = 0;
	let value = 0;
	const bytes: number[] = [];
	for (const ch of clean) {
		const idx = BASE32.indexOf(ch);
		if (idx < 0) throw new Error('secreto inválido');
		value = (value << 5) | idx;
		bits += 5;
		if (bits >= 8) {
			bytes.push((value >>> (bits - 8)) & 255);
			bits -= 8;
		}
	}
	return Buffer.from(bytes);
};

const hotp = (key: Buffer, counter: bigint): string => {
	const msg = Buffer.alloc(8);
	msg.writeBigUInt64BE(counter);
	const mac = createHmac('sha1', key).update(msg).digest();
	const offset = mac[mac.length - 1] & 0x0f;
	const code =
		((mac[offset] & 0x7f) << 24) | (mac[offset + 1] << 16) | (mac[offset + 2] << 8) | mac[offset + 3];
	return String(code % 1_000_000).padStart(6, '0');
};

/** Secreto nuevo de 160 bits en base32 (compatible con apps autenticadoras). */
export const makeSecret = (): string => encodeBase32(randomBytes(20));

/** URL otpauth para "agregar a mano" en la app (sin QR: se muestra el secreto). */
export const otpauthUrl = (secret: string, username: string): string =>
	`otpauth://totp/Posta:${encodeURIComponent(username)}?secret=${secret}&issuer=Posta`;

/** Verifica el código con ventana ±1 paso (reloj del teléfono vs servidor). */
export const verifyCode = (secret: string, code: string, whenMs: number = Date.now()): boolean => {
	if (!/^\d{6}$/.test(code.trim())) return false;
	let key: Buffer;
	try {
		key = decodeBase32(secret);
	} catch {
		return false;
	}
	const step = Math.floor(whenMs / 30_000);
	for (const s of [step - 1, step, step + 1]) {
		const expected = Buffer.from(hotp(key, BigInt(s)));
		const given = Buffer.from(code.trim());
		if (expected.length === given.length && timingSafeEqual(expected, given)) return true;
	}
	return false;
};
