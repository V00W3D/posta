// TYPE: Functional
// ROLE: Endpoint GET /admin/reports (paginated report list, admin only).
// RESPONSIBILITY: Declaring its own contract and listing via the service.
// MAIN OPERATION: listReports is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { requireRole } from '../../middleware/auth.ts';
import { listReportRows } from '../posts/common.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import type { OffsetPage } from '../../contract.ts';

const ReportsQuery = v.object({ estado: v.optional(v.string()) });

/**
 * The contract removes all doubt: admin-only read, offset page from the
 * admin caps (def 20, max 100); estado filters, an invalid one is 400.
 */
export const ListReportsContract = {
	path: '/admin/reportes',
	method: 'GET',
	summary: 'List reports with posta and reporter (admin).',
	tags: ['admin'],
	guards: [requireRole('admin')],
	page: { kind: 'offset', def: 20, max: 100 },
	I: [{ from: 'query', schema: ReportsQuery }],
	O: v.array(v.unknown()),
	outcomes: {
		200: 'OK',
		400: 'Datos inválidos',
		401: 'Sin sesión',
		403: 'Sin permiso'
	},
	examples: [{ title: 'reports', answers: [{ id: '0f3b2a1e-...' }], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /admin/reports.
 * Mount it with `app.route('/', listReports)`.
 */
export const listReports = defineEndpoint(ListReportsContract, async (ctx, c) => {
	// Admin guard ran before: without an admin this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const page = ctx.page as OffsetPage;
	const { filas: rows, total } = await listReportRows(page.limit, page.offset, ctx.query['estado'] as string | undefined);
	// Same headers the legacy paginado() set: total plus whether more remains.
	c.header('X-Total-Count', String(total));
	c.header('X-Has-More', String(page.offset + page.limit < Number(total)));
	return rows;
});
