// TYPE: Functional
// ROLE: Atributos libres del perfil: set propio con visibilidad por dato + lecturas públicas.
// RESPONSIBILITY: Validar y persistir los atributos de un usuario (claves libres normalizadas).
// MAIN OPERATION: reemplazarAtributos valida el set completo y lo reemplaza en una transacción.

// Claves libres, visibilidad por dato, filtros solo en mapa (decisión del dueño):
// la clave se guarda normalizada (trim + minúsculas) para agrupar "Guiso"/"guiso".

import { and, eq, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../config/pgsql.ts';
import { userAtributos, users } from '../../schema.ts';
import {
	chequearClaveMapa,
	ErrorCampo,
	type Atributo
} from 'posta-shared';

export type { Atributo };

/** Mapea ErrorCampo del esquema compartido a 400 con el formato del borde. */
export function campo400(e: unknown): never {
	if (e instanceof ErrorCampo) throw new HTTPException(400, { message: `Datos inválidos: ${e.campo}: ${e.message}` });
	throw e;
}

// Reemplaza el set completo del dueño en una transacción: si falla el
// insert, no se pierde lo anterior (el delete y los inserts van juntos).
export async function reemplazarAtributos(userId: string, items: Atributo[]): Promise<Atributo[]> {
	const db = orm();
	await db.transaction(async (t) => {
		await t.delete(userAtributos).where(eq(userAtributos.userId, userId));
		if (items.length > 0)
			await t.insert(userAtributos).values(items.map((a) => ({ userId, ...a })));
	});
	return items;
}

/** Atributos del dueño (todos, incluidos privados), ordenados por clave. */
export async function atributosPropios(userId: string): Promise<Atributo[]> {
	const filas = await orm()
		.select({ clave: userAtributos.clave, valor: userAtributos.valor, visible: userAtributos.visible })
		.from(userAtributos)
		.where(eq(userAtributos.userId, userId))
		.orderBy(userAtributos.clave);
	return filas;
}

/** Atributos públicos de un username (solo visibles; case-insensitive); inexistente o borrado → 404. */
export async function atributosPublicos(username: string): Promise<Atributo[]> {
	const u = await orm().select({ id: users.id }).from(users).where(sql`lower(${users.username}) = lower(${username}) AND ${users.deleted} = false`).limit(1);
	const row = u[0];
	if (!row) throw new HTTPException(404, { message: 'No encontrado' });
	return orm()
		.select({ clave: userAtributos.clave, valor: userAtributos.valor, visible: userAtributos.visible })
		.from(userAtributos)
		.where(and(eq(userAtributos.userId, row.id), eq(userAtributos.visible, true)))
		.orderBy(userAtributos.clave);
}

/** Claves distintas con conteo de parcelas que la muestran (solo visibles). */
export async function clavesDelMapa(): Promise<Array<{ clave: string; terrenos: number }>> {
	const filas = await orm()
		.select({ clave: userAtributos.clave, terrenos: sql<string>`COUNT(DISTINCT ${userAtributos.userId})`.as('terrenos') })
		.from(userAtributos)
		.innerJoin(users, eq(users.id, userAtributos.userId))
		.where(and(eq(userAtributos.visible, true), eq(users.deleted, false)))
		.groupBy(userAtributos.clave)
		.orderBy(userAtributos.clave);
	return filas.map((f) => ({ clave: f.clave, terrenos: Number(f.terrenos) }));
}

/** Valores con conteo de parcelas para una clave (solo visibles; métricas y chips del filtro). */
export async function valoresDelMapa(clave: string): Promise<Array<{ valor: string; terrenos: number }>> {
	let c: string;
	try {
		c = chequearClaveMapa(clave);
	} catch (e) {
		campo400(e);
	}
	const filas = await orm()
		.select({ valor: userAtributos.valor, terrenos: sql<string>`COUNT(DISTINCT ${userAtributos.userId})`.as('terrenos') })
		.from(userAtributos)
		.innerJoin(users, eq(users.id, userAtributos.userId))
		.where(and(eq(userAtributos.clave, c), eq(userAtributos.visible, true), eq(users.deleted, false)))
		.groupBy(userAtributos.valor)
		.orderBy(userAtributos.valor);
	return filas.map((f) => ({ valor: f.valor, terrenos: Number(f.terrenos) }));
}

/** Visibles por usuario para el mapa: userId → [{clave, valor}]. */
export async function visiblesPorUsuario(userIds: string[]): Promise<Map<string, Atributo[]>> {
	const por = new Map<string, Atributo[]>();
	if (userIds.length === 0) return por;
	const filas = await orm()
		.select({ userId: userAtributos.userId, clave: userAtributos.clave, valor: userAtributos.valor })
		.from(userAtributos)
		.where(and(eq(userAtributos.visible, true), sql`${userAtributos.userId} IN (${sql.join(userIds.map((id) => sql`${id}::uuid`), sql`, `)})`))
		.orderBy(userAtributos.clave);
	for (const f of filas) {
		const l = por.get(f.userId) ?? [];
		l.push({ clave: f.clave, valor: f.valor, visible: true });
		por.set(f.userId, l);
	}
	return por;
}
