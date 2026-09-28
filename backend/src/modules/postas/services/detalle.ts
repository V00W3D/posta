// TYPE: Functional
// ROLE: Detalle público (vigente aunque resuelta).
// RESPONSIBILITY: Traer la posta con sus items, sin nada de HTTP.
// MAIN OPERATION: verPosta — detalle; falla si (404 formato ajeno o inexistente).

import { HTTPException } from 'hono/http-exception';
import { eq, sql } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { postas } from '../../../schema.ts';
import { itemsDe, postaDetallePorId, postaJson } from './store.ts';

// Detalle público (vigente aunque resuelta); 404 sin oráculo.
// Cada lectura suma una vista (+1) antes de devolver.
export async function verPosta(id: string): Promise<Record<string, unknown>> {
	const r = await postaDetallePorId(id);
	if (!r) throw new HTTPException(404, { message: 'No encontrado' });
	await orm().update(postas).set({ vistas: sql`${postas.vistas} + 1` }).where(eq(postas.id, id));
	return postaJson({ ...r, vistas: r.vistas + 1 }, await itemsDe(id));
}
