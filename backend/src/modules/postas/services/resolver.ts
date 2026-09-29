// TYPE: Functional
// ROLE: Cierre propio (la regla expira se cierra sola).
// RESPONSIBILITY: Marcar resuelta la posta propia y avisar al tablero, sin HTTP.
// MAIN OPERATION: resolverPosta — resuelve (idempotente); falla si (400 expira, 404 ajena).

import { and, eq, gt, isNull, or } from 'drizzle-orm';
import { sql } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { HTTPException } from 'hono/http-exception';
import { postas } from '../../../schema.ts';
import { postaDetallePorId, postaJson } from './store.ts';

// Marca la posta propia o la del grupo con permiso como resuelta (expira se cierra sola: 400).
export async function resolverPosta(userId: string, id: string): Promise<Record<string, unknown>> {
	const { puedeEditarPosta } = await import('./autoria.ts');
	if (!(await puedeEditarPosta(userId, id))) throw new HTTPException(404, { message: 'No encontrado' });
	const filas = await orm()
		.select({ reglaResolucion: postas.reglaResolucion, resolved: postas.resolved })
		.from(postas)
		.where(and(eq(postas.id, id), eq(postas.deleted, false)))
		.limit(1);
	const est = filas[0];
	if (!est) throw new HTTPException(404, { message: 'No encontrado' });
	if (est.resolved) {
		const r = await postaDetallePorId(id);
		if (!r) throw new HTTPException(404, { message: 'No encontrado' });
		return postaJson(r);
	}
	if (est.reglaResolucion === 'expira')
		throw new HTTPException(400, {
			message: 'Datos inválidos: ' + 'la regla expira se cierra sola, no se marca'
		});
	await orm()
		.update(postas)
		.set({ resolved: true, resolvedBy: userId })
		.where(
			and(
				eq(postas.id, id),
				eq(postas.deleted, false),
				eq(postas.resolved, false),
				or(isNull(postas.expiresAt), gt(postas.expiresAt, sql`now()`))
			)
		);
	const r = await postaDetallePorId(id);
	if (!r) throw new HTTPException(404, { message: 'No encontrado' });
	return postaJson(r);
}
