// TYPE: Functional
// ROLE: Cierre propio espejo de services/resolver.rs (la regla expira se cierra sola).
// RESPONSIBILITY: Marcar resuelta la posta propia y avisar al tablero, sin HTTP.
// MAIN OPERATION: resolverPosta — resuelve (idempotente); falla si (400 expira, 404 ajena).

import { and, eq, gt, isNull, or } from 'drizzle-orm';
import { sql } from 'drizzle-orm';
import { orm, log } from '../../../db.ts';
import { HTTPException } from 'hono/http-exception';
import { difundir } from '../../../tablero.ts';
import { postas } from '../../../schema.ts';
import { postaDetallePorId, postaJson, esUuid, usernameDe } from './store.ts';

// Marca la posta propia como resuelta (expira se cierra sola: 400).
export async function resolverPosta(userId: string, id: string): Promise<Record<string, unknown>> {
	if (!esUuid(id)) throw new HTTPException(404, { message: 'No encontrado' });
	const filas = await orm()
		.select({ reglaResolucion: postas.reglaResolucion, resolved: postas.resolved })
		.from(postas)
		.where(and(eq(postas.id, id), eq(postas.authorId, userId), eq(postas.deleted, false)))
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
				eq(postas.authorId, userId),
				eq(postas.deleted, false),
				eq(postas.resolved, false),
				or(isNull(postas.expiresAt), gt(postas.expiresAt, sql`now()`))
			)
		);
	difundir('resuelta', { id, actor: await usernameDe(userId) });
	const r = await postaDetallePorId(id);
	if (!r) throw new HTTPException(404, { message: 'No encontrado' });
	return postaJson(r);
}
