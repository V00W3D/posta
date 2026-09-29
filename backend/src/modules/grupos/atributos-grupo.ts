// TYPE: Functional
// ROLE: Atributos de grupos sobre la misma tabla user_atributos con owner_tipo/owner_id.
// RESPONSIBILITY: Leer solo los atributos visibles de uno o varios grupos.
// MAIN OPERATION: visiblesPorGrupo devuelve grupoId → [{clave, valor}] solo visibles.

import { and, eq, sql } from 'drizzle-orm';
import { orm } from '../../config/pgsql.ts';
import { userAtributos } from '../../schema.ts';
import type { Atributo } from '../world/atributos.ts';

// Propósito: misma tabla que usuarios (PERF-03) con owner_tipo='grupo'; sin tablas paralelas.
export async function visiblesPorGrupo(grupoIds: string[]): Promise<Map<string, Atributo[]>> {
	const por = new Map<string, Atributo[]>();
	if (grupoIds.length === 0) return por;
	const filas = await orm()
		.select({ ownerId: userAtributos.ownerId, clave: userAtributos.clave, valor: userAtributos.valor })
		.from(userAtributos)
		.where(and(eq(userAtributos.ownerTipo, 'grupo'), eq(userAtributos.visible, true), sql`${userAtributos.ownerId} IN (${sql.join(grupoIds.map((id) => sql`${id}::uuid`), sql`, `)})`))
		.orderBy(userAtributos.clave);
	for (const f of filas) {
		if (!f.ownerId) continue;
		const l = por.get(f.ownerId) ?? [];
		l.push({ clave: f.clave, valor: f.valor, visible: true });
		por.set(f.ownerId, l);
	}
	return por;
}
