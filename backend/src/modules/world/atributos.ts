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

export interface Atributo {
	clave: string;
	valor: string;
	visible: boolean;
}

export const MAX_ATRIBUTOS = 20;

/** Normaliza la clave: trim + minúsculas (agrupa "Guiso"/"guiso", se guarda normalizada). */
export function normalizarClave(clave: string): string {
	return clave.trim().toLowerCase();
}

// Valida un item ya parseado (1–30 chars c/u tras trim; visible bool).
// Caso previsible → 400 con mensaje, no caída.
function validarItem(a: { clave: string; valor: string; visible?: boolean }, i: number): Atributo {
	const clave = normalizarClave(a.clave);
	const valor = a.valor.trim();
	if (clave.length < 1 || clave.length > 30)
		throw new HTTPException(400, { message: `Datos inválidos: atributos[${i}].clave: de 1 a 30 caracteres` });
	if (valor.length < 1 || valor.length > 30)
		throw new HTTPException(400, { message: `Datos inválidos: atributos[${i}].valor: de 1 a 30 caracteres` });
	return { clave, valor, visible: a.visible ?? true };
}

/** Valida el set completo: array, máx 20, sin claves duplicadas tras normalizar. */
export function validarSet(items: unknown): Atributo[] {
	if (!Array.isArray(items))
		throw new HTTPException(400, { message: 'Datos inválidos: atributos: arreglo requerido' });
	if (items.length > MAX_ATRIBUTOS)
		throw new HTTPException(400, { message: `Datos inválidos: atributos: máximo ${MAX_ATRIBUTOS} por usuario` });
	const vistos = new Set<string>();
	const out: Atributo[] = items.map((raw, i) => {
		const r = raw as { clave?: unknown; valor?: unknown; visible?: unknown };
		if (typeof r?.clave !== 'string' || typeof r?.valor !== 'string')
			throw new HTTPException(400, { message: `Datos inválidos: atributos[${i}]: clave y valor de texto requeridos` });
		if (r.visible !== undefined && typeof r.visible !== 'boolean')
			throw new HTTPException(400, { message: `Datos inválidos: atributos[${i}].visible: booleano requerido` });
		const v = validarItem({ clave: r.clave, valor: r.valor, visible: r.visible as boolean | undefined }, i);
		if (vistos.has(v.clave))
			throw new HTTPException(400, { message: `Datos inválidos: atributos[${i}].clave: duplicada (${v.clave})` });
		vistos.add(v.clave);
		return v;
	});
	return out;
}

// Reemplaza el set completo del dueño: borra e inserta lo validado.
export async function reemplazarAtributos(userId: string, items: Atributo[]): Promise<Atributo[]> {
	const db = orm();
	await db.delete(userAtributos).where(eq(userAtributos.userId, userId));
	if (items.length > 0)
		await db.insert(userAtributos).values(items.map((a) => ({ userId, ...a })));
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

/** Atributos públicos de un username (solo visibles); username inexistente → 404. */
export async function atributosPublicos(username: string): Promise<Atributo[]> {
	const u = await orm().select({ id: users.id }).from(users).where(and(eq(users.username, username), eq(users.deleted, false))).limit(1);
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
	const c = normalizarClave(clave);
	if (c.length < 1 || c.length > 30)
		throw new HTTPException(400, { message: 'Datos inválidos: clave: de 1 a 30 caracteres' });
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
