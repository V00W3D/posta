// TYPE: Functional
// ROLE: Baja lógica propia (deleted, difunde borrada).
// RESPONSIBILITY: Archivar la posta propia, sin nada de HTTP.
// MAIN OPERATION: borrarPosta — archiva; falla si (404 ajena o inexistente).

import { log } from '../../../config/logger.ts';
import { and, eq } from 'drizzle-orm';
import { sql } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { HTTPException } from 'hono/http-exception';
import { postas } from '../../../schema.ts';

// Archiva la posta propia o la del grupo con permiso (GRUP-03).
// Propósito: baja lógica idempotente; qué falla si: segunda vez era 404.
// Efecto: borrada desaparece del feed/mapa/guardados/búsqueda, 200 siempre al dueño.
export async function borrarPosta(userId: string, id: string): Promise<void> {
	// El guard único ya exigió autoría (FUND-04); acá no se revalida.
	const devueltas = await orm()
		.update(postas)
		.set({ deleted: true, deletedAt: sql`now()` })
		.where(and(eq(postas.id, id), eq(postas.deleted, false)))
		.returning({ id: postas.id });
	if (devueltas.length > 0) {
		log.info(JSON.stringify({ evento: 'posta borrada', ...{ postaId: id } }));
		return;
	}
	// Idempotente: ya borrada y con permiso da 200; inexistente/ajena da 404
	// (el guard deja pasar la propia borrada para llegar acá).
	const filas = await orm()
		.select({ id: postas.id })
		.from(postas)
		.where(eq(postas.id, id))
		.limit(1);
	if (!filas[0]) throw new HTTPException(404, { message: 'No encontrado' });
	void userId;
	return;
}
