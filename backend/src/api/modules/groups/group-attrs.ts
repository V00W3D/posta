// TYPE: Functional
// ROLE: Atributos visibles por grupo.
// RESPONSIBILITY: Resolver atributos de perfil visibles según grupos.
// MAIN OPERATION: visibleAttributesByGroup.

import { and, eq, sql } from 'drizzle-orm';
import { orm } from '../../../db.ts';
import { userAttributes } from '../../../schema/auth.ts';
import { type Attribute } from '../world/attributes.ts';

/** Atributos visibles por grupo (dueño → lista). */
export const visibleAttributesByGroup = async (groupIds: string[]): Promise<Map<string, Attribute[]>> => {
	const byOwner = new Map<string, Attribute[]>();
	if (groupIds.length === 0) return byOwner;
	const rows = await orm()
		.select({ ownerId: userAttributes.ownerId, clave: userAttributes.key, valor: userAttributes.value })
		.from(userAttributes)
		.where(and(eq(userAttributes.ownerType, 'grupo'), eq(userAttributes.visible, true), sql`${userAttributes.ownerId} IN (${sql.join(groupIds.map((id) => sql`${id}::uuid`), sql`, `)})`))
		.orderBy(userAttributes.key);
	for (const f of rows) {
		if (!f.ownerId) continue;
		const l = byOwner.get(f.ownerId) ?? [];
		l.push({ clave: f.clave, valor: f.valor, visible: true });
		byOwner.set(f.ownerId, l);
	}
	return byOwner;
}
