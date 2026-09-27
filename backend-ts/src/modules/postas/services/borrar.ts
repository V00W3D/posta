// TYPE: Functional
// ROLE: Baja lógica propia espejo de services/borrar.rs (deleted, difunde borrada).
// RESPONSIBILITY: Archivar la posta propia, sin nada de HTTP.
// MAIN OPERATION: borrarPosta — archiva; falla si (404 ajena o inexistente).

import { and, eq } from 'drizzle-orm';
import { sql } from 'drizzle-orm';
import { orm, log } from '../../../db.ts';
import { HTTPException } from 'hono/http-exception';
import { difundir } from '../../../tablero.ts';
import { postas } from '../../../schema.ts';
import { esUuid, usernameDe } from './store.ts';

// Archiva la posta propia (baja lógica).
export async function borrarPosta(userId: string, id: string): Promise<void> {
	if (!esUuid(id)) throw new HTTPException(404, { message: 'No encontrado' });
	const devueltas = await orm()
		.update(postas)
		.set({ deleted: true, deletedAt: sql`now()` })
		.where(and(eq(postas.id, id), eq(postas.authorId, userId), eq(postas.deleted, false)))
		.returning({ id: postas.id });
	if (devueltas.length === 0) throw new HTTPException(404, { message: 'No encontrado' });
	log('info', 'posta borrada', { postaId: id });
	difundir('borrada', { id, actor: await usernameDe(userId) });
}
