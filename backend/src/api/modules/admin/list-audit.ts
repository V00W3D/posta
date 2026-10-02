// TYPE: Functional
// ROLE: Endpoint GET /admin/auditoria (paginated audit log with filters, admin only).
// RESPONSIBILITY: Declaring its own contract and reading via drizzle directly.
// MAIN OPERATION: listAudit is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { and, desc, eq, gte, lte, sql } from 'drizzle-orm';
import { requerirRol } from '../../../modules/auth/guard.ts';
import { orm } from '../../../config/pgsql.ts';
import { auditoria } from '../../../schema.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import type { OffsetPage } from '../../contract.ts';

const AuditQuery = v.object({
	accion: v.optional(v.string()),
	actor: v.optional(v.string()),
	desde: v.optional(v.string()),
	hasta: v.optional(v.string())
});

/**
 * The contract removes all doubt: admin-only read, offset page from the
 * admin caps (def 20, max 100), filters by action/actor/date; a bad date
 * is 400 with field. Read-only: no write ever touches the audit log.
 */
export const ListAuditContract = {
	path: '/admin/auditoria',
	method: 'GET',
	summary: 'List audit records with filters (admin).',
	tags: ['admin'],
	guards: [requerirRol('admin')],
	page: { kind: 'offset', def: 20, max: 100 },
	I: [{ from: 'query', schema: AuditQuery }],
	O: v.array(v.unknown()),
	outcomes: {
		200: 'OK',
		400: 'Datos inválidos',
		401: 'Sin sesión',
		403: 'Sin permiso'
	},
	examples: [{ title: 'auditoría', answers: [{ id: '0f3b2a1e-...' }], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /admin/auditoria.
 * Mount it with `app.route('/', listAudit)`.
 */
export const listAudit = defineEndpoint(ListAuditContract, async (ctx, c) => {
	// Admin guard ran before: without an admin this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const page = ctx.page as OffsetPage;
	const q = ctx.query as { accion?: string; actor?: string; desde?: string; hasta?: string };
	const conds = [];
	if (q.accion?.trim()) conds.push(eq(auditoria.accion, q.accion.trim()));
	if (q.actor?.trim()) conds.push(eq(auditoria.actorId, q.actor.trim()));
	if (q.desde?.trim()) {
		const d = new Date(q.desde.trim());
		if (Number.isNaN(d.getTime()))
			throw new HTTPException(400, {
				message: 'Datos inválidos: desde no es fecha',
				cause: { field: 'desde' }
			});
		conds.push(gte(auditoria.createdAt, d));
	}
	if (q.hasta?.trim()) {
		const h = new Date(q.hasta.trim());
		if (Number.isNaN(h.getTime()))
			throw new HTTPException(400, {
				message: 'Datos inválidos: hasta no es fecha',
				cause: { field: 'hasta' }
			});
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
		.limit(page.limit)
		.offset(page.offset);
	const total = await orm()
		.select({ n: sql<string>`COUNT(*)`.as('n') })
		.from(auditoria)
		.where(donde);
	// Same headers the legacy paginado() set: total plus whether more remains.
	c.header('X-Total-Count', String(total[0]?.n ?? filas.length));
	c.header('X-Has-More', String(page.offset + page.limit < Number(total[0]?.n ?? filas.length)));
	return filas;
});
