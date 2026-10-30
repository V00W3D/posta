// TYPE: Functional
// ROLE: Explore: global board and people/group search.
// RESPONSIBILITY: Global feed and text search for people and groups.
// DEFINES: ver marcadores por bloque.
import { orm } from '../../../db.ts';
import { users } from '../../../schema/auth.ts';
import { optionalUser } from '../../middleware/auth.ts';
import { fetchSettingsFor } from '../auth/settings.ts';
import { and, eq, or, sql } from 'drizzle-orm';
import * as v from 'valibot';

/**
 * Personas visibles cuyo username contiene q (sin los ocultos de búsqueda).
 * @param raw Texto crudo de ?q=.
 * @returns Hasta 20 filas { username, foto_url, bio }.
 */
/** Símbolo exportado `findPeople`. */
export const findPeople = async (raw: string): Promise<unknown[]> => {
	const q = raw.trim().slice(0, 60);
	if (!q) return [];
	const like = `%${q}%`;
	const tsQuery = sql`plainto_tsquery('spanish', ${q})`;
	const rows = await orm()
		.select({ id: users.id, username: users.username, photoUrl: users.photoUrl, bio: users.bio })
		.from(users)
		.where(and(eq(users.deleted, false), sql`("users"."busqueda" @@ ${tsQuery} OR ${users.username} ILIKE ${like})`))
		.orderBy(sql`ts_rank("users"."busqueda", ${tsQuery}) DESC`, users.username)
		.limit(20);
	// Fuera de búsqueda (aparece_en_busqueda=false) no aparece.
	let hidden = new Set<string>();
	try {
		const settingsMap = await fetchSettingsFor(rows.map((r) => r.id));
		hidden = new Set([...settingsMap.entries()].filter(([, a]) => !a.aparece_en_busqueda).map(([id]) => id));
	} catch { /* sin ajustes = aparece */ }
	return rows
		.filter((r) => !hidden.has(r.id))
		.map((r) => ({ username: r.username, foto_url: r.photoUrl, bio: r.bio }));
};


