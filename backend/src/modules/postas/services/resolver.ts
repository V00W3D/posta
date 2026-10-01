// TYPE: Functional
// ROLE: Cierre propio (la regla expira se cierra sola).
// RESPONSIBILITY: Marcar resuelta la posta y avisar a interesados, sin HTTP.
// MAIN OPERATION: resolverPosta — resuelve (idempotente); falla si (400 expira, 404 inexistente).

import { and, asc, eq, gt, isNull, like, or } from 'drizzle-orm';
import { sql } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { HTTPException } from 'hono/http-exception';
import { postas } from '../../../schema.ts';
import { postaDetallePorId, postaJson } from './store.ts';

// SOC-13: avisa a adheridos y guardados (una vez por usuario, sin el autor).
export async function notificarResuelta(postaId: string): Promise<void> {
	try {
		const { postaInteracciones, postas: tablaPostas } = await import('../../../schema.ts');
		const { notificar } = await import('../../social/notificaciones.ts');
		const p = await orm().select({ authorId: tablaPostas.authorId }).from(tablaPostas).where(eq(tablaPostas.id, postaId)).limit(1);
		const autor = p[0]?.authorId ?? null;
		const filas = await orm().select({ userId: postaInteracciones.userId }).from(postaInteracciones).where(eq(postaInteracciones.postaId, postaId));
		const vistos = new Set<string>();
		for (const f of filas) {
			if (f.userId === autor || vistos.has(f.userId)) continue;
			vistos.add(f.userId);
			await notificar({ destinatario: f.userId, tipo: 'resuelta', actor: autor, objetoTipo: 'posta', objetoId: postaId, agrupaClave: `resuelta:${postaId}` });
		}
	} catch { /* resolver ya quedó; el aviso es secundario */ }
}

// POST-08: con `claim`, `resolved_by` es la primera persona adherida que se la
// lleva; sin adhesiones, el autor.

// Marca resuelta la posta (el guard único soloAutor ya verificó autoría en la
// ruta; acá no se re-chequea dueño). Expira se cierra sola: 400. Fija nunca
// vence (expires_at null). Idempotente: resuelta dos veces responde 200.
export async function resolverPosta(userId: string, id: string): Promise<Record<string, unknown>> {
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
	let resolvedBy = userId;
	if (est.reglaResolucion === 'claim') {
		const { postaInteracciones: inter } = await import('../../../schema.ts');
		const adh = await orm()
			.select({ userId: inter.userId })
			.from(inter)
			.where(and(eq(inter.postaId, id), like(inter.tipo, 'adhesion:%')))
			.orderBy(asc(inter.createdAt))
			.limit(1);
		if (adh[0]?.userId) resolvedBy = adh[0].userId;
	}
	await orm()
		.update(postas)
		.set({ resolved: true, resolvedBy })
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
	await notificarResuelta(id);
	return postaJson(r);
}
