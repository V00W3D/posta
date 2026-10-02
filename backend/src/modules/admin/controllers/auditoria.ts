// TYPE: Functional
// ROLE: Endpoint GET /admin/auditoria (lista paginada con filtros, solo admin).
// RESPONSIBILITY: Listar registros de auditoria por acción/actor/fecha sin editar ni borrar.
// MAIN OPERATION: auditoriaHandler pagina con filtros accion/actor/desde/hasta.

import * as v from 'valibot';
import { and, desc, eq, gte, lte, sql } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { auditoria } from '../../../schema.ts';
import { handler, PaginacionQuery, paginacion, paginado } from '../../../api/validation.ts';

const FiltrosQuery = v.object({
	...PaginacionQuery.entries,
	accion: v.optional(v.string()),
	actor: v.optional(v.string()),
	desde: v.optional(v.string()),
	hasta: v.optional(v.string())
});

// Propósito: el admin ve quién hizo qué, sobre quién, cuándo y desde qué
// IP. Solo lectura: no hay POST/PATCH/DELETE sobre auditoria en ningún lado.
export const auditoriaHandler = handler({
	query: FiltrosQuery,
	handler: async (c, { query }) => {
		const { limit, offset } = paginacion(query, 'admin');
		const conds = [];
		if (query.accion?.trim()) conds.push(eq(auditoria.accion, query.accion.trim()));
		if (query.actor?.trim()) conds.push(eq(auditoria.actorId, query.actor.trim()));
		if (query.desde?.trim()) {
			const d = new Date(query.desde.trim());
			if (Number.isNaN(d.getTime()))
				return c.json({ error: { code: 'VALIDATION', message: 'Datos inválidos: desde no es fecha', field: 'desde' } }, 400);
			conds.push(gte(auditoria.createdAt, d));
		}
		if (query.hasta?.trim()) {
			const h = new Date(query.hasta.trim());
			if (Number.isNaN(h.getTime()))
				return c.json({ error: { code: 'VALIDATION', message: 'Datos inválidos: hasta no es fecha', field: 'hasta' } }, 400);
			conds.push(lte(auditoria.createdAt, h));
		}
		const donde = conds.length > 0 ? and(...conds) : undefined;
		const filas = await orm()
			.select({
				id: auditoria.id,
				actor_id: auditoria.actorId,
				accion: auditoria.accion,
				objeto_tipo: auditoria.objetoTipo,
				objeto_id: auditoria.objetoId,
				detalle: auditoria.detalle,
				ip: auditoria.ip,
				created_at: auditoria.createdAt
			})
			.from(auditoria)
			.where(donde)
			.orderBy(desc(auditoria.createdAt))
			.limit(limit)
			.offset(offset);
		const total = await orm()
			.select({ n: sql<string>`COUNT(*)`.as('n') })
			.from(auditoria)
			.where(donde);
		paginado(c, String(total[0]?.n ?? filas.length), limit, offset);
		return c.json(filas, 200);
	}
});
