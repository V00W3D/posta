// TYPE: Functional
// ROLE: Lógica de admin).
// RESPONSIBILITY: Operar usuarios con Drizzle sin nada de HTTP; frena con 409 lo que deje sin admin.
// MAIN OPERATION: listarUsuarios, cambiarRol y darDeBaja (el controller exige AdminUser y loguea).

import { and, desc, eq, sql } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { HTTPException } from 'hono/http-exception';
import { roles, users } from '../../../schema.ts';

import { ROL } from 'posta-shared';
import { liberarParcela } from '../../world/parcelas.ts';

// Texto único del contrato para rol inválido (lo usan la validación previa y el resguardo post-lookup).
const ROL_INVALIDO = `Datos inválidos: role vale ${ROL.join(' o ')}`;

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

// Lista usuarios no borrados con su rol (limit/offset ya acotados por paginacion(), base admin).
export async function listarUsuarios(
	limit: number,
	offset: number
): Promise<{ filas: Record<string, unknown>[]; total: string }> {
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
		.where(eq(users.deleted, false))
		.orderBy(desc(users.createdAt))
		.limit(limit)
		.offset(offset);
	const total = await orm()
		.select({ n: sql<string>`COUNT(*)`.as('n') })
		.from(users)
		.where(eq(users.deleted, false));
	return { filas, total: String(total[0]?.n ?? filas.length) };
}

// Cambia el rol (admin|user); al último admin es 409.
export async function cambiarRol(id: string, roleRaw: string): Promise<Record<string, unknown>> {
	const role = roleRaw.trim();
	if (!(ROL as readonly string[]).includes(role))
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

// Baja lógica; al último admin es 409. Libera la parcela sin mover a nadie:
// AUTH-12 no existe (sin motivo de baja) → se deja 'reservada' (ver parcelas.ts).
export async function darDeBaja(id: string): Promise<void> {
	if (await esUltimoAdmin(id)) {
		throw new HTTPException(409, {
			message: 'no podés borrar al último admin, pasale primero el rol a otro'
		});
	}
	await orm().transaction(async (t) => {
		const devueltas = await t
			.update(users)
			.set({ deleted: true, deletedAt: sql`now()` })
			.where(and(eq(users.id, id), eq(users.deleted, false)))
			.returning({ id: users.id });
		if (devueltas.length === 0) throw new HTTPException(404, { message: 'No encontrado' });
		await liberarParcela(t, id);
	});
}
