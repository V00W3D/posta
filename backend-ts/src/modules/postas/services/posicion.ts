// TYPE: Functional
// ROLE: Movimiento del papelito espejo de services/posicion.rs (solo autor, difunde movida).
// RESPONSIBILITY: Mover la posta propia y avisar al tablero, sin nada de HTTP.
// MAIN OPERATION: moverPosta — mueve; falla si (403 ajena, 404 inexistente).

import { and, eq, gt, isNull, or } from 'drizzle-orm';
import { sql } from 'drizzle-orm';
import { orm, log } from '../../../db.ts';
import { HTTPException } from 'hono/http-exception';
import { difundir } from '../../../tablero.ts';
import { postas, users } from '../../../schema.ts';
import { postaDetallePorId, postaJson, esUuid } from './store.ts';

// Mueve el papelito propio; ajena es 403 (se ve la fila, se niega la acción).
export async function moverPosta(
	userId: string,
	id: string,
	x: number,
	y: number
): Promise<Record<string, unknown>> {
	if (!esUuid(id)) throw new HTTPException(404, { message: 'No encontrado' });
	const filas = await orm()
		.select({ authorId: postas.authorId, authorUsername: users.username })
		.from(postas)
		.innerJoin(users, eq(users.id, postas.authorId))
		.where(and(eq(postas.id, id), eq(postas.deleted, false)))
		.limit(1);
	const r = filas[0];
	if (!r) throw new HTTPException(404, { message: 'No encontrado' });
	if (r.authorId !== userId) throw new HTTPException(403, { message: 'Prohibido' });
	const devueltas = await orm()
		.update(postas)
		.set({ posX: x, posY: y })
		.where(
			and(
				eq(postas.id, id),
				eq(postas.authorId, userId),
				eq(postas.deleted, false),
				or(isNull(postas.expiresAt), gt(postas.expiresAt, sql`now()`))
			)
		)
		.returning({ id: postas.id });
	if (devueltas.length === 0) throw new HTTPException(404, { message: 'No encontrado' });
	log('info', 'papelito movido', { postaId: id });
	difundir('movida', { id, x, y, actor: r.authorUsername });
	const out = await postaDetallePorId(id);
	if (!out) throw new HTTPException(404, { message: 'No encontrado' });
	return postaJson(out);
}
