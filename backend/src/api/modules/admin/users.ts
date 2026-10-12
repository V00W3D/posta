// TYPE: Functional
// ROLE: User admin: list, role, delete and restore.
// RESPONSIBILITY: User service, list, role change, delete and restore.
// DEFINES: ver marcadores por bloque.
import { ROLE, SEARCH_LIMITS } from '../../../contracts/index.ts';
import { orm } from '../../../db.ts';
import { roles, users } from '../../../schema/auth.ts';
import { Contract, OffsetPage } from '../../contract.ts';
import { enforceOrigin, ipOf, requireRole } from '../../middleware/auth.ts';
import { Ctx, defineEndpoint } from '../../mount.ts';
import { revokeUser } from '../auth/session.ts';
import { audit } from './moderation.ts';
import { and, desc, eq, sql } from 'drizzle-orm';
import { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── users-admin.ts:  Administración de usuarios (lista, rol, baja, restaura). ──
/** Entrada para cambiar el rol de un usuario (`admin` o `user`). */
export const ChangeRoleInput = v.object({
	role: v.pipe(v.string(), v.minLength(1, 'el rol es obligatorio'))
});

// Texto único del contrato para rol inválido (lo usan la validación previa y el resguardo post-lookup).
const INVALID_ROLE = `Datos inválidos: role vale ${ROLE.join(' o ')}`;

const isLastAdmin = async (id: string): Promise<boolean> => {
	const rows = await orm()
		.select({
			otros: sql<string>`COUNT(*) FILTER (WHERE ${users.id} <> ${id})`.as('otros'),
			propio: sql<string>`COUNT(*) FILTER (WHERE ${users.id} = ${id})`.as('propio')
		})
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(and(eq(roles.name, 'admin'), eq(users.deleted, false)));
	const r = rows[0];
	if (!r) return false;
	return Number(r.propio) > 0 && Number(r.otros) + Number(r.propio) <= 1;
}

// Lista con buscador (q en username/email, case-insensitive) y filtros rol/estado/tipo.
// Devuelve tipo_cuenta y deleted; jamás pass_hash/tokens/teléfonos sin verificar
// (no se seleccionan: vphone/phone quedan fuera a propósito).
/** Columnas públicas del usuario para el panel admin (sin hashes ni tokens). */
/** Símbolo exportado `adminUserSelect`. */
export const adminUserSelect = () => ({
	id: users.id,
	username: users.username,
	email: users.email,
	role: roles.name,
	tipo_cuenta: users.accountType,
	deleted: users.deleted,
	created_at: users.createdAt
});

/** Filtros del listado de usuarios (buscador por username/email, rol, estado y tipo). */
export type AdminFilters = {
	q?: string;
	rol?: string;
	estado?: string;
	tipo?: string;
}
/**
 * Lista usuarios con buscador y filtros, sin exponer hashes ni tokens.
 * @param limit - Cantidad máxima de filas.
 * @param offset - Desplazamiento para paginar.
 * @param filters - Buscador y filtros de rol, estado y tipo.
 * @returns Filas y total como claves del contrato.
 */
/** Símbolo exportado `listUsersAdmin`. */
export const listUsersAdmin = async (
	limit: number,
	offset: number,
	filters: AdminFilters = {}
): Promise<{ filas: Record<string, unknown>[]; total: string }> => { // WIRE: filas/total son claves JSON del contrato, se mantienen.
	const conditions: ReturnType<typeof eq>[] = [];
	if (filters.q?.trim()) {
		const q = `%${filters.q.trim().toLowerCase()}%`;
		conditions.push(sql`(${sql`lower(${users.username})`} LIKE ${q} OR ${sql`lower(${users.email})`} LIKE ${q})` as unknown as ReturnType<typeof eq>);
	}
	if (filters.rol === 'admin' || filters.rol === 'user')
		conditions.push(eq(roles.name, filters.rol) as unknown as ReturnType<typeof eq>);
	if (filters.tipo === 'persona' || filters.tipo === 'empresa')
		conditions.push(eq(users.accountType, filters.tipo) as unknown as ReturnType<typeof eq>);
	if (filters.estado === 'activo') conditions.push(eq(users.deleted, false));
	else if (filters.estado === 'baja') conditions.push(eq(users.deleted, true));
	else conditions.push(eq(users.deleted, false));
	const whereClause = and(...conditions);
	const rows = await orm()
		.select(adminUserSelect())
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(whereClause)
		.orderBy(desc(users.createdAt))
		.limit(limit)
		.offset(offset);
	const total = await orm()
		.select({ n: sql<string>`COUNT(*)`.as('n') })
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(whereClause);
	return { filas: rows, total: String(total[0]?.n ?? rows.length) };
}

// Cambia el rol (admin|user); al último admin es 409, y auto-quite también es 409.
// Propósito: frena dejar el sistema sin admin y que un admin se saque el rol a sí mismo por error.
/**
 * Cambia el rol de un usuario cuidando no dejar el sistema sin admin.
 * @param id - Usuario afectado.
 * @param rawRole - Rol nuevo (`admin` o `user`).
 * @param actorId - Admin que actúa (no puede quitarse su propio rol).
 * @returns Fila actualizada del usuario.
 * @throws HTTPException 400 si el rol es inválido; 404 si no existe; 409 si es el último admin.
 */
/** Símbolo exportado `updateUserRole`. */
export const updateUserRole = async (
	id: string,
	rawRole: string,
	actorId?: string
): Promise<Record<string, unknown>> => {
	const role = rawRole.trim();
	if (!(ROLE as readonly string[]).includes(role))
		throw new HTTPException(400, { message: INVALID_ROLE });
	if (actorId && actorId === id && role === 'user') {
		throw new HTTPException(409, {
			message: 'no podés quitarte tu propio rol de admin, pasáselo primero a otro'
		});
	}
	if (role === 'user' && (await isLastAdmin(id))) {
		throw new HTTPException(409, {
			message: 'no podés sacarle el rol al último admin, pasale primero el rol a otro'
		});
	}
	const roleRows = await orm()
		.select({ id: roles.id })
		.from(roles)
		.where(eq(roles.name, role))
		.limit(1);
	if (!roleRows[0]) throw new HTTPException(400, { message: INVALID_ROLE });
	const updated = await orm()
		.update(users)
		.set({ roleId: roleRows[0].id })
		.where(and(eq(users.id, id), eq(users.deleted, false)))
		.returning({ id: users.id });
	if (updated.length === 0) throw new HTTPException(404, { message: 'No encontrado' });
	const rows = await orm()
		.select(adminUserSelect())
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(eq(users.id, id))
		.limit(1);
	const row = rows[0];
	if (!row) throw new HTTPException(404, { message: 'No encontrado' });
	return row as Record<string, unknown>;
}

// Baja lógica por admin; al último admin es 409. Revoca
// las sesiones (tokens) y oculta perfil/posts.
// AUTH-12: motivo 'admin' — el login no la restaura sola (solo la voluntaria).
/**
 * Da de baja un usuario: marca borrado y revoca sus sesiones.
 * @param id - Usuario a dar de baja.
 * @throws HTTPException 404 si no existe; 409 si es el último admin.
 */
/** Símbolo exportado `deactivateUser`. */
export const deactivateUser = async (id: string): Promise<void> => {
	if (await isLastAdmin(id)) {
		throw new HTTPException(409, {
			message: 'no podés borrar al último admin, pasale primero el rol a otro'
		});
	}
	await orm().transaction(async (t) => {
		const updated = await t
			.update(users)
			.set({ deleted: true, deletedAt: sql`now()`, deactivationReason: 'admin' })
			.where(and(eq(users.id, id), eq(users.deleted, false)))
			.returning({ id: users.id });
		if (updated.length === 0) throw new HTTPException(404, { message: 'No encontrado' });
	});
	await revokeUser(id, 'session');
}

// Restaura una baja lógica (mínimo ADM-01: no existía restaurar).
// Propósito: vuelve deleted=false.
/**
 * Restaura una baja lógica.
 * @param id - Usuario a restaurar.
 * @returns Fila actualizada del usuario.
 * @throws HTTPException 404 si no existe.
 */
/** Símbolo exportado `restoreDeletedUser`. */
export const restoreDeletedUser = async (id: string): Promise<Record<string, unknown>> => {
	const updated = await orm()
		.update(users)
		.set({ deleted: false, deletedAt: null, deactivationReason: null })
		.where(eq(users.id, id))
		.returning({ id: users.id });
	if (updated.length === 0) throw new HTTPException(404, { message: 'No encontrado' });
	const rows = await orm()
		.select(adminUserSelect())
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(eq(users.id, id))
		.limit(1);
	return rows[0] as Record<string, unknown>;
}

// ── list-users.ts:  Endpoint GET /admin/users (paginated user list with filters, admin only). ──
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
	path: '/admin/usuarios',
	method: 'GET',
	summary: 'List users with search and filters (admin).',
	tags: ['admin'],
	guards: [requireRole('admin')],
	page: { kind: 'offset', def: 20, max: 100 },
	I: [{ from: 'query', schema: ListUsersQuery }],
	O: v.array(v.unknown()),
	outcomes: {
		200: 'OK',
	},
	examples: [{ title: 'usuarios', answers: [{ id: '0f3b2a1e-...' }] }]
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

// ── change-user-role.ts:  Endpoint PATCH /admin/users/:id/rol (change role, admin only). ──
const UserIdParams = v.object({ id: v.pipe(v.string(), v.uuid()) });

/**
 * The contract removes all doubt: admin-only write (origin + role),
 * uuid param (malformed → 404 without oracle), body validated with field.
 */
export const ChangeUserRoleContract = {
	path: '/admin/usuarios/:id/rol',
	method: 'PATCH',
	summary: 'Change a user role (admin).',
	tags: ['admin'],
	guards: [enforceOrigin, requireRole('admin')],
	I: [
		{ from: 'params', schema: UserIdParams },
		{ from: 'body', schema: ChangeRoleInput }
	],
	O: v.unknown(),
	outcomes: {
		200: 'Rol cambiado',
	},
	examples: [{ title: 'hace admin', sends: { role: 'admin' }, answers: { id: '0f3b2a1e-...' } }]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /admin/users/:id/rol.
 * Mount it with `app.route('/', changeUserRole)`.
 */
export const changeUserRole = defineEndpoint(ChangeUserRoleContract, async (ctx, c) => {
	// Admin guard ran before: without an admin this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const id = String(ctx.params['id']);
	const body = ctx.body as { role: string };
	const row = await updateUserRole(id, body.role, ctx.user.userId);
	// La auditoría es registro, no parte de la respuesta: ya quedó el cambio.
	await audit(ctx.user.userId, 'rol_cambiado', { tipo: 'usuario', id }, { role: body.role }, ipOf(c));
	return row;
});

// ── delete-user.ts:  Endpoint DELETE /admin/users/:id (logical delete, admin only). ──


/**
 * The contract removes all doubt: admin-only write, uuid param
 * (malformed → 404 without oracle), 204 with no body on success.
 */
export const DeleteUserContract = {
	path: '/admin/usuarios/:id',
	method: 'DELETE',
	summary: 'Delete a user (logical, admin).',
	tags: ['admin'],
	guards: [enforceOrigin, requireRole('admin')],
	I: [{ from: 'params', schema: UserIdParams }],
	O: v.unknown(),
	outcomes: {
		204: 'Dado de baja',
	},
	examples: [{ title: 'baja', answers: null }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /admin/users/:id.
 * Mount it with `app.route('/', deleteUser)`.
 */
export const deleteUser = defineEndpoint(DeleteUserContract, async (ctx, c) => {
	// Admin guard ran before: without an admin this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const id = String(ctx.params['id']);
	await deactivateUser(id);
	await audit(ctx.user.userId, 'usuario_baja', { tipo: 'usuario', id }, null, ipOf(c));
	return { status: 204 };
});

// ── restore-user.ts:  Endpoints PATCH + POST /admin/users/:id/restaurar (undo logical delete, admin only). ──


/**
 * The contract removes all doubt: admin-only write, uuid param
 * (malformed → 404 without oracle), answers the restored row.
 */
export const RestoreUserContract = {
	path: '/admin/usuarios/:id/restaurar',
	method: 'PATCH',
	summary: 'Restore a deleted user (admin).',
	tags: ['admin'],
	guards: [enforceOrigin, requireRole('admin')],
	I: [{ from: 'params', schema: UserIdParams }],
	O: v.unknown(),
	outcomes: {
		200: 'Restaurado',
	},
	examples: [{ title: 'restaura', answers: { id: '0f3b2a1e-...' } }]
} satisfies Contract;


/**
 * Restore helper: the service reverts the delete, the audit logs who did it.
 * Shared by both verbs so the two paths can never drift apart.
 */
const restore = async (ctx: Ctx, c: Context) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const id = String(ctx.params['id']);
	const row = await restoreDeletedUser(id);
	await audit(ctx.user.userId, 'usuario_restaurado', { tipo: 'usuario', id }, null, ipOf(c));
	return row;
};

/**
 * Ready Hono app answering PATCH /admin/users/:id/restaurar.
 * Mount it with `app.route('/', restoreUser)`.
 */
export const restoreUser = defineEndpoint(RestoreUserContract, restore);
