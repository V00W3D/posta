// TYPE: Functional
// ROLE: Lógica de admin espejo del Rust: listar usuarios, cambiar rol y baja (último resguardo).
// RESPONSIBILITY: Operar usuarios con Drizzle sin nada de HTTP; frena con 409 lo que deje sin admin.
// MAIN OPERATION: listarUsuarios, cambiarRol y darDeBaja (el controller exige AdminUser y loguea).

import { and, desc, eq, sql } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { HTTPException } from 'hono/http-exception';
import { roles, users } from '../../../schema.ts';

// Texto único del contrato para rol inválido (lo usan la validación previa y el resguardo post-lookup).
const ROL_INVALIDO = 'Datos inválidos: role vale admin o user';

async function esUltimoAdmin(id: string): Promise<boolean> {
	const filas = await orm()
		.select({
			otros: sql<string>`COUNT(*) FILTER (WHERE ${users.id} <> ${id})`.as('otros'),
			propio: sql<string>`COUNT(*) FILTER (WHERE ${users.id} = ${id})`.as('propio')
		})
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(and(eq(roles.name, 'admin'), eq(users.deleted, false)));
	const r = filas[0];
	if (!r) return false;
	return Number(r.propio) > 0 && Number(r.otros) + Number(r.propio) <= 1;
}

// Lista usuarios no borrados con su rol (limit default 20 máx 100, offset default 0).
export async function listarUsuarios(
	limitRaw: string | undefined,
	offsetRaw: string | undefined
): Promise<Record<string, unknown>[]> {
	const limit = Number(limitRaw ?? 20);
	const offset = Number(offsetRaw ?? 0);
	if (!Number.isInteger(limit) || limit < 1 || limit > 100)
		throw new HTTPException(400, { message: 'Datos inválidos: ' + 'limit: limit va de 1 a 100' });
	if (!Number.isInteger(offset) || offset < 0)
		throw new HTTPException(400, {
			message: 'Datos inválidos: ' + 'offset: offset no es negativo'
		});
	return orm()
		.select({
			id: users.id,
			username: users.username,
			email: users.email,
			role: roles.name,
			created_at: users.createdAt
		})
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(eq(users.deleted, false))
		.orderBy(desc(users.createdAt))
		.limit(limit)
		.offset(offset);
}

// Cambia el rol (admin|user); al último admin es 409.
export async function cambiarRol(id: string, roleRaw: string): Promise<Record<string, unknown>> {
	const role = roleRaw.trim();
	if (role !== 'admin' && role !== 'user')
		throw new HTTPException(400, { message: ROL_INVALIDO });
	if (role === 'user' && (await esUltimoAdmin(id))) {
		throw new HTTPException(409, {
			message: 'no podés sacarle el rol al último admin, pasale primero el rol a otro'
		});
	}
	const rolFilas = await orm()
		.select({ id: roles.id })
		.from(roles)
		.where(eq(roles.name, role))
		.limit(1);
	if (!rolFilas[0]) throw new HTTPException(400, { message: ROL_INVALIDO });
	const devueltas = await orm()
		.update(users)
		.set({ roleId: rolFilas[0].id })
		.where(and(eq(users.id, id), eq(users.deleted, false)))
		.returning({ id: users.id });
	if (devueltas.length === 0) throw new HTTPException(404, { message: 'No encontrado' });
	const filas = await orm()
		.select({
			id: users.id,
			username: users.username,
			email: users.email,
			role: roles.name,
			created_at: users.createdAt
		})
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(eq(users.id, id))
		.limit(1);
	const fila = filas[0];
	if (!fila) throw new HTTPException(404, { message: 'No encontrado' });
	return fila as Record<string, unknown>;
}

// Baja lógica; al último admin es 409.
export async function darDeBaja(id: string): Promise<void> {
	if (await esUltimoAdmin(id)) {
		throw new HTTPException(409, {
			message: 'no podés borrar al último admin, pasale primero el rol a otro'
		});
	}
	const devueltas = await orm()
		.update(users)
		.set({ deletedAt: sql`now()` })
		.where(and(eq(users.id, id), eq(users.deleted, false)))
		.returning({ id: users.id });
	if (devueltas.length === 0) throw new HTTPException(404, { message: 'No encontrado' });
}
