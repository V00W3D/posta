// TYPE: Functional
// ROLE: Tienda y nombres de usuario.
// RESPONSIBILITY: Datos de negocio, horario válido y nombres.
// MAIN OPERATION: saveStore, horarioValid, checkNames, namesOf.

import { eq } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { ATTRIBUTE_LIMITS, ACCOUNT_LIMITS, fieldError } from '../../../contracts/index.ts';
import * as v from 'valibot';
import { orm } from '../../../db.ts';
import { userAttributes, userNames, users } from '../../../schema/auth.ts';
import { saveAttribute } from './attributes.ts';


/**
 * Tienda del dueño (rubro, dirección, horario, contacto; viven como atributos).
 */
export type Store = { rubro: string | null; direccion: string | null; horario: string | null; contacto: string | null };

/** Valida un horario legible (día + franja HH:MM-HH:MM). */
export const horarioValid = (raw: string): boolean => {
	const v = raw.trim().toLowerCase();
	if (v.length < ATTRIBUTE_LIMITS.valor.min || v.length > ATTRIBUTE_LIMITS.valor.max) return false;
	const dias = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'];
	if (!dias.some((d) => v.includes(d))) return false;
	const m = v.match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/);
	if (!m) return false;
	const h = [Number(m[1]), Number(m[3])];
	const mi = [Number(m[2]), Number(m[4])];
	if (h.some((x) => x < 0 || x > 23) || mi.some((x) => x < 0 || x > 59)) return false;
	return h[0] * 60 + mi[0] < h[1] * 60 + mi[1];
}

// Guarda la tienda del dueño: solo empresa (persona → 403); horario inválido → 400.
// Efecto: hace upsert de las claves provistas como atributos visibles.
/**
 * Guarda la tienda del dueño como atributos visibles (solo empresa).
 * @param userId Dueño.
 * @param body Campos a guardar.
 * @returns La tienda resultante.
 * @throws HTTPException 403 si no es empresa; 400 si el horario u otro campo es inválido.
 */
/** Símbolo exportado `saveStore`. */
export const saveStore = async (userId: string, body: Record<string, unknown>): Promise<Store> => {
	const db = orm();
	const me = await db.select({ tipo: users.accountType }).from(users).where(eq(users.id, userId)).limit(1);
	const tipo = (me[0]?.tipo as string | undefined) ?? 'persona';
	if (tipo !== 'empresa') throw new HTTPException(403, { message: 'No tenés permiso para eso' });
	const campos: Array<'rubro' | 'direccion' | 'horario' | 'contacto'> = ['rubro', 'direccion', 'horario', 'contacto'];
	for (const k of campos) {
		const v = body[k];
		if (v === undefined) continue;
		if (typeof v !== 'string' || v.trim().length < ATTRIBUTE_LIMITS.valor.min || v.trim().length > ATTRIBUTE_LIMITS.valor.max)
			throw new HTTPException(400, { message: `Datos inválidos: ${k}: texto de 1 a 30 caracteres` });
		if (k === 'horario' && !horarioValid(v))
			throw new HTTPException(400, { message: 'Datos inválidos: horario: día y franja HH:MM-HH:MM requeridos' });
	}
	for (const k of campos) {
		const v = body[k];
		if (v === undefined) continue;
		await saveAttribute(userId, k, { valor: (v as string).trim(), visible: true });
	}
	const rows = await db
		.select({ clave: userAttributes.key, valor: userAttributes.value })
		.from(userAttributes)
		.where(eq(userAttributes.userId, userId));
	const get = (k: string) => rows.find((f) => f.clave === k)?.valor ?? null;
	return { rubro: get('rubro'), direccion: get('direccion'), horario: get('horario'), contacto: get('contacto') };
}

/**
 * Valida el nombre (nombre + segundos + apellidos) según límites de cuenta.
 * @param raw Cuerpo crudo con first_name, middle_names y last_names.
 * @returns Partes normalizadas.
 * @throws FieldError si alguna parte no cumple.
 */
/** Símbolo exportado `checkNames`. */
export const checkNames = (raw: { first_name?: unknown; middle_names?: unknown; last_names?: unknown }): {
	first: string;
	middles: string[];
	lasts: string[];
} => {
	if (typeof raw.first_name !== 'string' || !raw.first_name.trim() || raw.first_name.trim().length > ACCOUNT_LIMITS.nombre.max)
		throw fieldError('first_name', 'el nombre debe medir 1 a 100 caracteres');
	const midsRaw = raw.middle_names ?? [];
	if (!Array.isArray(midsRaw) || midsRaw.length > ACCOUNT_LIMITS.segundosNames.max)
		throw fieldError('middle_names', 'como mucho 10 segundos nombres');
	const lastsRaw = raw.last_names;
	if (!Array.isArray(lastsRaw) || lastsRaw.length < ACCOUNT_LIMITS.apellidos.min || lastsRaw.length > ACCOUNT_LIMITS.apellidos.max)
		throw fieldError('last_names', 'de 1 a 10 apellidos');
	const first = raw.first_name.trim();
	const middles = midsRaw.map((m) => { if (typeof m !== 'string') throw fieldError('middle_names', 'texto requerido'); return m.trim(); }).filter(Boolean);
	const lasts = (lastsRaw as unknown[]).map((a) => { if (typeof a !== 'string' || !a.trim()) throw fieldError('last_names', 'apellido no vacío requerido'); return (a as string).trim(); });
	if (lasts.length === 0) throw fieldError('last_names', 'de 1 a 10 apellidos');
	return { first, middles, lasts };
}

/**
 * Lee el nombre del usuario desde user_names (partes ordenadas).
 * @param userId Dueño.
 * @returns Nombre en partes (first, middles, lasts).
 */
/** Símbolo exportado `namesOf`. */
export const namesOf = async (userId: string) => {
	const rows = await orm().select().from(userNames).where(eq(userNames.userId, userId));
	const first = rows.filter((f) => f.kind === 'first').sort((a, b) => a.position - b.position).map((f) => f.name)[0] ?? '';
	const middles = rows.filter((f) => f.kind === 'additional').sort((a, b) => a.position - b.position).map((f) => f.name);
	const lasts = rows.filter((f) => f.kind === 'last').sort((a, b) => a.position - b.position).map((f) => f.name);
	return { first_name: first, middle_names: middles, last_names: lasts };
}
