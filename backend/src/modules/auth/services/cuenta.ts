// TYPE: Functional
// ROLE: Cambio de credenciales propias (clave, email, teléfono) vía tokens.*.
// RESPONSIBILITY: Verificar identidad y aplicar cambios limpiando verificación, sin HTTP.
// MAIN OPERATION: cambiarPassword/pedirCambioEmail/confirmarCambioEmail/cambiarTelefono/pedirCambioTelefono/confirmarCambioTelefono — revocan o emiten según el dato.

import { log } from '../../../config/logger.ts';
import { and, eq, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../../config/pgsql.ts';
import { users } from '../../../schema.ts';
import { buscarCodigo, consumir, emitir } from './tokens.ts';
import { revocarTodasMenos } from './sesiones.ts';
import { codigo6, enmascarar } from './codigos.ts';

const EMAIL_CHANGE_SECS = 900;
const PHONE_CHANGE_SECS = 900;

function error400(msg: string): HTTPException {
	return new HTTPException(400, { message: msg });
}

async function hashPassword(plain: string): Promise<string> {
	return Bun.password.hash(plain, { algorithm: 'argon2id' });
}

// Cambia la clave: verifica la actual con Argon2 y revoca las otras sesiones.
// Propósito: rotar la credencial sin cerrar la sesión actual.
// Falla si: clave actual incorrecta (400 con campo actual).
export async function cambiarPassword(
	userId: string,
	familiaActual: string | null,
	actual: string,
	nueva: string
): Promise<number> {
	const filas = await orm()
		.select({ passHash: users.passHash })
		.from(users)
		.where(and(eq(users.id, userId), eq(users.deleted, false)))
		.limit(1);
	const u = filas[0];
	const ok = u ? await Bun.password.verify(actual, u.passHash) : false;
	if (!ok) throw new HTTPException(400, { message: 'la clave actual no coincide', cause: { field: 'actual' } });
	await orm().update(users).set({ passHash: await hashPassword(nueva) }).where(eq(users.id, userId));
	return revocarTodasMenos(userId, familiaActual);
}

// Pide el cambio de email: verifica clave, exige unicidad y emite email_change.
// Propósito: atar el email nuevo a un código enviado al destino nuevo.
// Falla si: clave incorrecta (400), email duplicado (409).
export async function pedirCambioEmail(userId: string, password: string, email: string): Promise<number> {
	const nuevo = email.trim().toLowerCase();
	const filas = await orm()
		.select({ passHash: users.passHash })
		.from(users)
		.where(and(eq(users.id, userId), eq(users.deleted, false)))
		.limit(1);
	const u = filas[0];
	const ok = u ? await Bun.password.verify(password, u.passHash) : false;
	if (!ok) throw new HTTPException(400, { message: 'la clave actual no coincide', cause: { field: 'password' } });
	const choque = await orm()
		.select({ id: users.id })
		.from(users)
		.where(sql`lower(${users.email}) = ${nuevo}`)
		.limit(1);
	if (choque[0] && choque[0].id !== userId)
		throw new HTTPException(409, { message: 'ese email ya está en uso', cause: { field: 'email' } });
	if (choque[0] && choque[0].id === userId)
		throw error400('Datos inválidos: es tu email actual');
	const code = codigo6();
	await emitir({ userId, kind: 'email_change', ttlSecs: EMAIL_CHANGE_SECS, payload: nuevo, codigo: code });
	log.info(
		JSON.stringify({ evento: 'código de cambio de email (sin SMTP real)', destino: enmascarar(nuevo), codigo: code })
	);
	return EMAIL_CHANGE_SECS;
}

// Confirma el cambio de email: consume el código, aplica y limpia vemail.
// Propósito: activar el email nuevo como no verificado avisando al anterior.
// Falla si: código inválido/vencido/reusado (400), email tomado en carrera (409).
export async function confirmarCambioEmail(userId: string, code: string): Promise<string> {
	let row;
	try {
		row = await buscarCodigo(userId, 'email_change', code);
	} catch (e) {
		if (e instanceof HTTPException && (e.status === 401 || e.status === 429)) {
			if (e.status === 429) throw e;
			throw error400('Datos inválidos: código inválido o vencido');
		}
		throw e;
	}
	const nuevo = (row.payload ?? '').trim().toLowerCase();
	if (!nuevo) throw error400('Datos inválidos: el pedido no trae email nuevo');
	const prev = await orm().select({ email: users.email }).from(users).where(eq(users.id, userId)).limit(1);
	const anterior = prev[0]?.email ?? '';
	try {
		await consumir(row.id);
	} catch (e) {
		if (e instanceof HTTPException && e.status === 401) throw error400('Datos inválidos: código inválido o vencido');
		throw e;
	}
	try {
		await orm().update(users).set({ email: nuevo, vemail: null }).where(eq(users.id, userId));
	} catch {
		throw new HTTPException(409, { message: 'ese email ya está en uso', cause: { field: 'email' } });
	}
	log.info(JSON.stringify({ evento: 'email cambiado, avisar al anterior (sin SMTP real)', destino: enmascarar(anterior) }));
	return nuevo;
}

// Cambia el teléfono y lo deja sin verificar.
// Propósito: actualizar el contacto; la verificación se hace en /verify.
// Falla si: usuario inexistente (400).
export async function cambiarTelefono(userId: string, phone: string): Promise<string> {
	const tel = phone.trim();
	const filas = await orm().select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1);
	if (!filas[0]) throw error400('Datos inválidos: usuario inexistente');
	await orm().update(users).set({ phone: tel, vphone: null }).where(eq(users.id, userId));
	return tel;
}

// Pide el cambio de teléfono: verifica clave y emite phone_change al número nuevo.
// Propósito: atar el teléfono nuevo a un código sin tocar el anterior hasta confirmar.
// Falla si: clave incorrecta (400 con campo password), teléfono duplicado (409).
export async function pedirCambioTelefono(userId: string, password: string, phone: string): Promise<number> {
	const nuevo = phone.trim();
	const filas = await orm()
		.select({ passHash: users.passHash })
		.from(users)
		.where(and(eq(users.id, userId), eq(users.deleted, false)))
		.limit(1);
	const u = filas[0];
	const ok = u ? await Bun.password.verify(password, u.passHash) : false;
	if (!ok) throw new HTTPException(400, { message: 'la clave actual no coincide', cause: { field: 'password' } });
	const choque = await orm().select({ id: users.id }).from(users).where(eq(users.phone, nuevo)).limit(1);
	if (choque[0] && choque[0].id !== userId)
		throw new HTTPException(409, { message: 'ese teléfono ya está en uso', cause: { field: 'phone' } });
	if (choque[0] && choque[0].id === userId)
		throw error400('Datos inválidos: es tu teléfono actual');
	const code = codigo6();
	await emitir({ userId, kind: 'phone_change', ttlSecs: PHONE_CHANGE_SECS, payload: nuevo, codigo: code });
	log.info(
		JSON.stringify({ evento: 'código de cambio de teléfono (sin SMS real)', destino: enmascarar(nuevo), codigo: code })
	);
	return PHONE_CHANGE_SECS;
}

// Confirma el cambio de teléfono: consume el código y aplica el nuevo sin verificar.
// Propósito: el anterior sigue vigente hasta que el código del nuevo se confirma.
// Falla si: código inválido/vencido/reusado (400), teléfono tomado en carrera (409).
export async function confirmarCambioTelefono(userId: string, code: string): Promise<string> {
	let row;
	try {
		row = await buscarCodigo(userId, 'phone_change', code);
	} catch (e) {
		if (e instanceof HTTPException && (e.status === 401 || e.status === 429)) {
			if (e.status === 429) throw e;
			throw error400('Datos inválidos: código inválido o vencido');
		}
		throw e;
	}
	const nuevo = (row.payload ?? '').trim();
	if (!nuevo) throw error400('Datos inválidos: el pedido no trae teléfono nuevo');
	try {
		await consumir(row.id);
	} catch (e) {
		if (e instanceof HTTPException && e.status === 401) throw error400('Datos inválidos: código inválido o vencido');
		throw e;
	}
	try {
		await orm().update(users).set({ phone: nuevo, vphone: null }).where(eq(users.id, userId));
	} catch {
		throw new HTTPException(409, { message: 'ese teléfono ya está en uso', cause: { field: 'phone' } });
	}
	return nuevo;
}
