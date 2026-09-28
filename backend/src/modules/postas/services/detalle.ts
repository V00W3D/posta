// TYPE: Functional
// ROLE: Detalle público (vigente aunque resuelta).
// RESPONSIBILITY: Traer la posta con sus items, sin nada de HTTP.
// MAIN OPERATION: verPosta — detalle; falla si (404 formato ajeno o inexistente).

import { HTTPException } from 'hono/http-exception';
import { eq, sql } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { postas } from '../../../schema.ts';
import { itemsDe, postaDetallePorId, postaJson } from './store.ts';
import { conteosDe, miasDe, viveEnDe } from './adhesiones.ts';

// Detalle público (vigente aunque resuelta); 404 sin oráculo.
// Cada lectura suma una vista (+1) antes de devolver.
// userId opcional: sin sesión mis_adhesiones es [].
export async function verPosta(
	id: string,
	userId: string | null = null
): Promise<Record<string, unknown>> {
	const r = await postaDetallePorId(id);
	if (!r) throw new HTTPException(404, { message: 'No encontrado' });
	await orm().update(postas).set({ vistas: sql`${postas.vistas} + 1` }).where(eq(postas.id, id));
	const [conteos, mias, vive] = await Promise.all([
		conteosDe([id]),
		userId ? miasDe(userId, [id]) : Promise.resolve({} as Record<string, string[]>),
		viveEnDe([r.author_id])
	]);
	return {
		...postaJson({ ...r, vistas: r.vistas + 1 }, await itemsDe(id)),
		adhesiones: conteos[id] ?? {},
		mis_adhesiones: userId ? (mias[id] ?? []) : [],
		author_vive_en: vive[r.author_id] ?? null
	};
}
