// TYPE: Functional
// ROLE: Lectura unica de ajustes de privacidad y avisos.
import { SETTINGS_DEFAULT, type Settings, withDefaults } from '../../../contracts/index.ts';
import { orm } from '../../../db.ts';
import { userSettings } from '../../../schema/auth.ts';
import { eq, inArray } from 'drizzle-orm';

// ── settings.ts:  Lectura única de ajustes de privacidad y avisos (PRIV-02). ──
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
		const rows = await orm().select({ userId: userSettings.userId, values: userSettings.valores }).from(userSettings).where(inArray(userSettings.userId, ids));
		for (const entry of rows) out.set(entry.userId, withDefaults(entry.values as unknown));
	} catch { /* defaults abajo */ }
	for (const id of ids) if (!out.has(id)) out.set(id, structuredClone(SETTINGS_DEFAULT));
	return out;
}
