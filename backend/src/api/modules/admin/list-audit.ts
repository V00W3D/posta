// TYPE: Functional
// ROLE: Endpoint GET /admin/auditLog (paginated audit log with filters, admin only).
// RESPONSIBILITY: Declaring its own contract and reading via drizzle directly.
// MAIN OPERATION: listAudit is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { and, desc, eq, gte, lte, sql } from 'drizzle-orm';
import { requireRole } from '../../middleware/auth.ts';
import { orm } from '../../../db.ts';
import { auditLog } from '../../../schema/system.ts';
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
/** Símbolo exportado `ListAuditContract`. */
export const ListAuditContract = {
	path: '/admin/auditoria',
	method: 'GET',
	summary: 'List audit records with filters (admin).',
	tags: ['admin'],
	guards: [requireRole('admin')],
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
 * Ready Hono app answering GET /admin/auditLog.
 * Mount it with `app.route('/', listAudit)`.
 */
export const listAudit = defineEndpoint(ListAuditContract, async (ctx, c) => {
	// Admin guard ran before: without an admin this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const page = ctx.page as OffsetPage;
	const q = ctx.query as { accion?: string; actor?: string; desde?: string; hasta?: string };
	const conditions = [];
	if (q.accion?.trim()) conditions.push(eq(auditLog.action, q.accion.trim()));
	if (q.actor?.trim()) conditions.push(eq(auditLog.actorId, q.actor.trim()));
	if (q.desde?.trim()) {
		const startDate = new Date(q.desde.trim());
		if (Number.isNaN(startDate.getTime()))
			throw new HTTPException(400, {
				message: 'Datos inválidos: desde no es fecha',
				cause: { field: 'desde' }
			});
		conditions.push(gte(auditLog.createdAt, startDate));
	}
	if (q.hasta?.trim()) {
		const endDate = new Date(q.hasta.trim());
		if (Number.isNaN(endDate.getTime()))
			throw new HTTPException(400, {
				message: 'Datos inválidos: hasta no es fecha',
				cause: { field: 'hasta' }
			});
		conditions.push(lte(auditLog.createdAt, endDate));
	}
	const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
	const rows = await orm()
		.select({
			id: auditLog.id,
			actor_id: auditLog.actorId,
			accion: auditLog.action,
			objeto_tipo: auditLog.objectType,
			objeto_id: auditLog.objectId,
			detalle: auditLog.detail,
			ip: auditLog.ip,
			created_at: auditLog.createdAt
		})
		.from(auditLog)
		.where(whereClause)
		.orderBy(desc(auditLog.createdAt))
		.limit(page.limit)
		.offset(page.offset);
	const total = await orm()
		.select({ n: sql<string>`COUNT(*)`.as('n') })
		.from(auditLog)
		.where(whereClause);
	// Same headers the legacy paginado() set: total plus whether more remains.
	c.header('X-Total-Count', String(total[0]?.n ?? rows.length));
	c.header('X-Has-More', String(page.offset + page.limit < Number(total[0]?.n ?? rows.length)));
	return rows;
});
