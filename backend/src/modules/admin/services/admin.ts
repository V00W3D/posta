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
import { revocarUsuario } from '../../../api/modules/auth/common.ts';
import { parcelas } from '../../../schema.ts';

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

// Lista con buscador (q en username/email, case-insensitive) y filtros rol/estado/tipo.
// Devuelve tipo_cuenta y deleted; jamás pass_hash/tokens/teléfonos sin verificar
// (no se seleccionan: vphone/phone quedan fuera a propósito).
export interface FiltrosAdmin {
	q?: string;
	rol?: string;
	estado?: string;
	tipo?: string;
}
export async function listarUsuarios(
	limit: number,
	offset: number,
	filtros: FiltrosAdmin = {}
): Promise<{ filas: Record<string, unknown>[]; total: string }> {
	const conds: ReturnType<typeof eq>[] = [];
	if (filtros.q?.trim()) {
		const q = `%${filtros.q.trim().toLowerCase()}%`;
		conds.push(sql`(${sql`lower(${users.username})`} LIKE ${q} OR ${sql`lower(${users.email})`} LIKE ${q})` as unknown as ReturnType<typeof eq>);
	}
	if (filtros.rol === 'admin' || filtros.rol === 'user')
		conds.push(eq(roles.name, filtros.rol) as unknown as ReturnType<typeof eq>);
	if (filtros.tipo === 'persona' || filtros.tipo === 'empresa')
		conds.push(eq(users.tipoCuenta, filtros.tipo) as unknown as ReturnType<typeof eq>);
	if (filtros.estado === 'activo') conds.push(eq(users.deleted, false));
	else if (filtros.estado === 'baja') conds.push(eq(users.deleted, true));
	else conds.push(eq(users.deleted, false));
	const donde = and(...conds);
	const filas = await orm()
		.select({
			id: users.id,
			username: users.username,
			email: users.email,
			role: roles.name,
			tipo_cuenta: users.tipoCuenta,
			deleted: users.deleted,
			created_at: users.createdAt
		})
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(donde)
		.orderBy(desc(users.createdAt))
		.limit(limit)
		.offset(offset);
	const total = await orm()
		.select({ n: sql<string>`COUNT(*)`.as('n') })
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(donde);
	return { filas, total: String(total[0]?.n ?? filas.length) };
}

// Cambia el rol (admin|user); al último admin es 409, y auto-quite también es 409.
// Propósito: frena dejar el sistema sin admin y que un admin se saque el rol a sí mismo por error.
export async function cambiarRol(
	id: string,
	roleRaw: string,
	actorId?: string
): Promise<Record<string, unknown>> {
	const role = roleRaw.trim();
	if (!(ROL as readonly string[]).includes(role))
		throw new HTTPException(400, { message: ROL_INVALIDO });
	if (actorId && actorId === id && role === 'user') {
		throw new HTTPException(409, {
			message: 'no podés quitarte tu propio rol de admin, pasáselo primero a otro'
		});
	}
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
			tipo_cuenta: users.tipoCuenta,
			deleted: users.deleted,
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

// Baja lógica por admin; al último admin es 409. Libera la parcela sin mover
// a nadie, revoca las sesiones (tokens) y oculta perfil/postas/caja.
// AUTH-12: motivo 'admin' — el login no la restaura sola (solo la voluntaria).
export async function darDeBaja(id: string): Promise<void> {
	if (await esUltimoAdmin(id)) {
		throw new HTTPException(409, {
			message: 'no podés borrar al último admin, pasale primero el rol a otro'
		});
	}
	await orm().transaction(async (t) => {
		const devueltas = await t
			.update(users)
			.set({ deleted: true, deletedAt: sql`now()`, bajaMotivo: 'admin' })
			.where(and(eq(users.id, id), eq(users.deleted, false)))
			.returning({ id: users.id });
		if (devueltas.length === 0) throw new HTTPException(404, { message: 'No encontrado' });
		await liberarParcela(t, id);
	});
	await revocarUsuario(id, 'session');
}

// Restaura una baja lógica (mínimo ADM-01: no existía restaurar).
// Propósito: vuelve deleted=false y la parcela reservada a ocupada.
export async function restaurar(id: string): Promise<Record<string, unknown>> {
	const devueltas = await orm()
		.update(users)
		.set({ deleted: false, deletedAt: null, bajaMotivo: null })
		.where(eq(users.id, id))
		.returning({ id: users.id });
	if (devueltas.length === 0) throw new HTTPException(404, { message: 'No encontrado' });
	await orm()
		.update(parcelas)
		.set({ estado: 'ocupada', liberadaAt: null })
		.where(and(eq(parcelas.ocupanteId, id), eq(parcelas.ocupanteTipo, 'usuario')));
	const filas = await orm()
		.select({
			id: users.id,
			username: users.username,
			email: users.email,
			role: roles.name,
			tipo_cuenta: users.tipoCuenta,
			deleted: users.deleted,
			created_at: users.createdAt
		})
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(eq(users.id, id))
		.limit(1);
	return filas[0] as Record<string, unknown>;
}
