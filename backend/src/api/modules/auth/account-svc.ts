// TYPE: Functional
// ROLE: Lógica de cuenta (códigos, credenciales, baja).
// RESPONSIBILITY: Cambiar clave/email/teléfono y dar de baja sin nada de HTTP.
// MAIN OPERATION: changePasswordCredential, requestEmailChangeCode, deleteOwnAccount.

import { HTTPException } from 'hono/http-exception';
import { log } from '../../../api/telemetry.ts';
import { and, eq, sql } from 'drizzle-orm';
import { orm } from '../../../db.ts';
import { users } from '../../../schema/auth.ts';
import { searchCode, consume, emit, revokeUser, code6, mask } from './tokens.ts';
import { revokeAllExcept } from './session-svc.ts';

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
