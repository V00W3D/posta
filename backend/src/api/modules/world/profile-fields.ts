// TYPE: Functional
// ROLE: Campos simples de perfil (foto, bio) con upsert.
// RESPONSIBILITY: Lectura/escritura de foto y bio con validación.
// MAIN OPERATION: runUpsert, runSaveField, runReadField, photoDef, bioDef.

import { eq } from 'drizzle-orm';
import { isFieldError, checkBio, checkPhoto } from '../../../contracts/index.ts';
import { orm } from '../../../db.ts';
import { users } from '../../../schema/auth.ts';
import { markMediaUsage } from '../media/common.ts';
import { field400, saveAttribute } from './attributes.ts';

/**
 * Definición de campo simple de perfil (columna, claves de body/respuesta y validador).
 */
export type FieldDef = { column: 'photoUrl' | 'bio'; bodyKey: string; respKey: string; check: (raw: unknown) => string | null };

/** Shared upsert: creates or updates one owner pair. */
export const runUpsert = async (userId: string, key: string, body: Record<string, unknown>): Promise<unknown> =>
	saveAttribute(userId, key, body as { valor?: unknown; visible?: unknown });

/** Shared field write: validates, clears on empty, marks own-media usage for photos. */
export const runSaveField = async (userId: string, def: FieldDef, raw: unknown): Promise<Record<string, string | null>> => {
	let value: string | null;
	try {
		value = def.check(raw);
	} catch (e) {
		if (isFieldError(e)) field400(e);
		throw e;
	}
	await orm().update(users).set({ [def.column]: value } as Partial<typeof users.$inferInsert>).where(eq(users.id, userId));
	if (def.column === 'photoUrl' && value) {
		const m = /^https?:\/\/[^/]+(\/media\/[0-9a-f-]{36})/i.exec(value) ?? /^(\/media\/[0-9a-f-]{36})/i.exec(value);
		if (m) {
			await markMediaUsage(m[1]!.split('?')[0]!.split('/').pop()!, `perfil:${userId}`);
		}
	}
	return { [def.respKey]: value };
};

/** Shared field read: returns the owner's current value. */
export const runReadField = async (userId: string, def: FieldDef): Promise<Record<string, string | null>> => {
	const u = await orm().select({ [def.column]: users[def.column] }).from(users).where(eq(users.id, userId)).limit(1);
	return { [def.respKey]: (u[0] as Record<string, string | null> | undefined)?.[def.column] ?? null };
};

/**
 * Definición del campo foto de perfil.
 */
export const photoDef: FieldDef = { column: 'photoUrl', bodyKey: 'foto_url', respKey: 'foto_url', check: checkPhoto };
/**
 * Definición del campo bio de perfil.
 */
export const bioDef: FieldDef = { column: 'bio', bodyKey: 'bio', respKey: 'bio', check: checkBio };
// Claves libres, visibilidad por dato, filtros solo en mapa (decisión del dueño):
// la clave se guarda normalizada (trim + minúsculas) para agrupar "Guiso"/"guiso".

// Claves reservadas de empresa (PERF-04): rubro, dirección, horario y
// contacto solo valen si tipo_cuenta = empresa (400 si no). Sin columnas
// nuevas: viven como atributos. PENDIENTE: una empresa no puede pasar a
// persona con posts de venta publicadas (sin decidir).
/**
 * Claves de atributo reservadas a cuentas empresa (rubro, dirección, horario, contacto).
 */
