// TYPE: Functional
// ROLE: Endpoint GET /admin/users (paginated user list with filters, admin only).
// RESPONSIBILITY: Declaring its own contract and listing via the service.
// MAIN OPERATION: listUsers is a ready Hono app answering the contract.

import * as v from 'valibot';
import { SEARCH_LIMITS } from '../../../contracts/index.ts';
import { requireRole } from '../../middleware/auth.ts';
import { listUsersAdmin } from './users-admin.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import type { OffsetPage } from '../../contract.ts';
import { HTTPException } from 'hono/http-exception';

const ListUsersQuery = v.object({
	q: v.optional(v.pipe(v.string(), v.maxLength(SEARCH_LIMITS.qAdmin.max, 'la búsqueda es muy larga')), undefined),
	rol: v.optional(v.picklist(['admin', 'user'], 'rol vale admin o user'), undefined),
	estado: v.optional(v.picklist(['activo', 'baja'], 'estado vale activo o baja'), undefined),
	tipo: v.optional(v.picklist(['persona', 'empresa'], 'tipo vale persona o empresa'), undefined)
});

/**
 * The contract removes all doubt: admin-only read, offset page from the
 * admin caps (def 20, max 100), filters validated with field, answers the
 * row array with X-Total-Count/X-Has-More headers.
 */
/** Símbolo exportado `ListUsersContract`. */
export const ListUsersContract = {
	path: '/admin/users',
	method: 'GET',
	summary: 'List users with search and filters (admin).',
	tags: ['admin'],
	guards: [requireRole('admin')],
	page: { kind: 'offset', def: 20, max: 100 },
	I: [{ from: 'query', schema: ListUsersQuery }],
	O: v.array(v.unknown()),
	outcomes: {
		200: 'OK',
		400: 'Datos inválidos',
		401: 'Sin sesión',
		403: 'Sin permiso'
	},
	examples: [{ title: 'usuarios', answers: [{ id: '0f3b2a1e-...' }], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /admin/users.
 * Mount it with `app.route('/', listUsers)`.
 */
export const listUsers = defineEndpoint(ListUsersContract, async (ctx, c) => {
	// Admin guard ran before: without an admin this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const page = ctx.page as OffsetPage;
	const { filas: rows, total } = await listUsersAdmin(page.limit, page.offset, {
		q: ctx.query['q'] as string | undefined,
		rol: ctx.query['rol'] as 'admin' | 'user' | undefined,
		estado: ctx.query['estado'] as 'activo' | 'baja' | undefined,
		tipo: ctx.query['tipo'] as 'persona' | 'empresa' | undefined
	});
	// Same headers the legacy paginado() set: total plus whether more remains.
	c.header('X-Total-Count', String(total));
	c.header('X-Has-More', String(page.offset + page.limit < Number(total)));
	return rows;
});
