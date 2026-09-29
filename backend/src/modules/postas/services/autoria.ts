// TYPE: Functional
// ROLE: Autoría de postas para el guard único de dueño.
// RESPONSIBILITY: Resolver el autor de una posta (null si inexistente/borrada), sin HTTP.
// MAIN OPERATION: dueñoDePosta — devuelve el autor_id del :id, o null si no existe.

import { and, eq } from 'drizzle-orm';
import type { Context } from 'hono';
import { orm } from '../../../config/pgsql.ts';
import { postas } from '../../../schema.ts';

// Resuelve el dueño de la posta del :id para requerirDueño (pública: ajena es
// 403). Borrada o inexistente es null (404); el :id malformado también es null.
export async function dueñoDePosta(c: Context, _userId: string): Promise<string | null> {
	let id: string;
	try {
		id = c.req.param('id');
	} catch {
		return null;
	}
	if (!id) return null;
	const filas = await orm()
		.select({ authorId: postas.authorId })
		.from(postas)
		.where(and(eq(postas.id, id), eq(postas.deleted, false)))
		.limit(1);
	return filas[0]?.authorId ?? null;
}
