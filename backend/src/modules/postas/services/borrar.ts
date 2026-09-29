// TYPE: Functional
// ROLE: Baja lógica propia (deleted, difunde borrada).
// RESPONSIBILITY: Archivar la posta propia, sin nada de HTTP.
// MAIN OPERATION: borrarPosta — archiva; falla si (404 ajena o inexistente).

import { and, eq } from 'drizzle-orm';
import { sql } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { HTTPException } from 'hono/http-exception';
import { postas } from '../../../schema.ts';

// Archiva la posta propia o la del grupo con permiso (GRUP-03; el guard ya lo exigió).
export async function borrarPosta(userId: string, id: string): Promise<void> {
	const { puedeEditarPosta } = await import('./autoria.ts');
	if (!(await puedeEditarPosta(userId, id))) throw new HTTPException(404, { message: 'No encontrado' });
	const devueltas = await orm()
		.update(postas)
		.set({ deleted: true, deletedAt: sql`now()` })
		.where(and(eq(postas.id, id), eq(postas.deleted, false)))
		.returning({ id: postas.id });
	if (devueltas.length === 0) throw new HTTPException(404, { message: 'No encontrado' });
	console.info(JSON.stringify({ evento: 'posta borrada', ...{ postaId: id } }));
}
