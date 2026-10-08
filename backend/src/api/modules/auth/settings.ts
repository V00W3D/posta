// TYPE: Functional
// ROLE: Lectura única de ajustes de privacidad y avisos (PRIV-02).
// RESPONSIBILITY: Leer user_ajustes por una sola función con defaults si falta la fila.
// MAIN OPERATION: fetchSettings devuelve Ajustes fusionados; nadie lee el jsonb por su cuenta.

import { eq } from 'drizzle-orm';
import { orm } from '../../../db.ts';
import { userSettings } from '../../../schema/auth.ts';
import { SETTINGS_DEFAULT, withDefaults, type Settings } from '../../../contracts/index.ts';

// Propósito: una sola lectura para servicios (seguir, mensajes, buscar, crear, avisos).
// Si falla, devuelve defaults (fila ausente = defaults).
/** Símbolo exportado `fetchSettings`. */
export const fetchSettings = async (userId: string): Promise<Settings> => {
	try {
		const rows = await orm().select({ values: userSettings.valores }).from(userSettings).where(eq(userSettings.userId, userId)).limit(1);
		if (!rows[0]) return structuredClone(SETTINGS_DEFAULT);
		return withDefaults(rows[0].values as unknown);
	} catch {
		return structuredClone(SETTINGS_DEFAULT);
	}
}

/** Mapa de ajustes por lote (evita N+1 en listados). */
export const fetchSettingsFor = async (ids: string[]): Promise<Map<string, Settings>> => {
	const out = new Map<string, Settings>();
	if (!ids.length) return out;
	try {
		const { inArray } = await import('drizzle-orm');
		const rows = await orm().select({ userId: userSettings.userId, values: userSettings.valores }).from(userSettings).where(inArray(userSettings.userId, ids));
		for (const entry of rows) out.set(entry.userId, withDefaults(entry.values as unknown));
	} catch { /* defaults abajo */ }
	for (const id of ids) if (!out.has(id)) out.set(id, structuredClone(SETTINGS_DEFAULT));
	return out;
}
