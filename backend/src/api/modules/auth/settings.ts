// TYPE: Functional
// ROLE: Lectura única de ajustes de privacidad y avisos (PRIV-02).
// RESPONSIBILITY: Leer user_ajustes por una sola función con defaults si falta la fila.
// MAIN OPERATION: leerAjustes devuelve Ajustes fusionados; nadie lee el jsonb por su cuenta.

import { eq } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { userAjustes } from '../../../schema.ts';
import { AJUSTES_DEFAULT, conDefaults, type Ajustes } from 'posta-shared';

// Propósito: una sola lectura para servicios (seguir, mensajes, buscar, crear, avisos).
// Si falla, devuelve defaults (fila ausente = defaults).
export const leerAjustes = async (userId: string): Promise<Ajustes> => {
	try {
		const filas = await orm().select({ valores: userAjustes.valores }).from(userAjustes).where(eq(userAjustes.userId, userId)).limit(1);
		if (!filas[0]) return structuredClone(AJUSTES_DEFAULT);
		return conDefaults(filas[0].valores as unknown);
	} catch {
		return structuredClone(AJUSTES_DEFAULT);
	}
}

/** Mapa de ajustes por lote (evita N+1 en listados). */
export const leerAjustesDe = async (ids: string[]): Promise<Map<string, Ajustes>> => {
	const out = new Map<string, Ajustes>();
	if (!ids.length) return out;
	try {
		const { inArray } = await import('drizzle-orm');
		const filas = await orm().select({ userId: userAjustes.userId, valores: userAjustes.valores }).from(userAjustes).where(inArray(userAjustes.userId, ids));
		for (const f of filas) out.set(f.userId, conDefaults(f.valores as unknown));
	} catch { /* defaults abajo */ }
	for (const id of ids) if (!out.has(id)) out.set(id, structuredClone(AJUSTES_DEFAULT));
	return out;
}
