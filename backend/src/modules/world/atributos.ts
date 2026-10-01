// TYPE: Functional
// ROLE: Atributos libres del perfil: set propio con visibilidad por dato + lecturas públicas.
// RESPONSIBILITY: Validar y persistir los atributos de un usuario (claves libres normalizadas).
// MAIN OPERATION: reemplazarAtributos valida el set completo y lo reemplaza en una transacción.

// Claves libres, visibilidad por dato, filtros solo en mapa (decisión del dueño):
// la clave se guarda normalizada (trim + minúsculas) para agrupar "Guiso"/"guiso".

// Claves reservadas de empresa (PERF-04): rubro, dirección, horario y
// contacto solo valen si tipo_cuenta = empresa (400 si no). Sin columnas
// nuevas: viven como atributos. PENDIENTE: una empresa no puede pasar a
// persona con postas de venta publicadas (sin decidir).
export const CLAVES_EMPRESA = ['rubro', 'direccion', 'horario', 'contacto'] as const;

import { and, eq, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../config/pgsql.ts';
import { userAtributos, users } from '../../schema.ts';
import {
	ATRIBUTO_LIMITS,
	chequearClaveMapa,
	ClaveAtributoSchema,
	ErrorCampo,
	ValorAtributoSchema,
	type Atributo
} from 'posta-shared';
import * as v from 'valibot';

export type { Atributo };

/** Mapea ErrorCampo del esquema compartido a 400 con el formato del borde. */
export function campo400(e: unknown): never {
	if (e instanceof ErrorCampo) throw new HTTPException(400, { message: `Datos inválidos: ${e.campo}: ${e.message}` });
	throw e;
}

// Reemplaza el set completo del dueño en una transacción: si falla el
// insert, no se pierde lo anterior (el delete y los inserts van juntos).
// Propósito: valida el set y rechaza claves de empresa en cuentas persona.
// Falla con 400 si el set trae rubro/dirección/horario/contacto y la
// cuenta no es empresa; si falla, nada se persiste (transacción).
export async function reemplazarAtributos(userId: string, items: Atributo[]): Promise<Atributo[]> {
	const db = orm();
	const me = await db.select({ tipo: users.tipoCuenta }).from(users).where(eq(users.id, userId)).limit(1);
	const tipo = (me[0]?.tipo as string | undefined) ?? 'persona';
	const reservada = items.find((a) => (CLAVES_EMPRESA as readonly string[]).includes(a.clave) || a.clave === 'dirección');
	if (reservada && tipo !== 'empresa')
		throw new HTTPException(400, { message: `Datos inválidos: atributos: la clave '${reservada.clave}' es solo para cuentas empresa` });
	await db.transaction(async (t) => {
		await t.delete(userAtributos).where(eq(userAtributos.userId, userId));
		if (items.length > 0)
			await t.insert(userAtributos).values(items.map((a) => ({ userId, ...a })));
	});
	return items;
}

// PERF-04: alta/edición de un atributo por clave (upsert idempotente:
// clave repetida actualiza el valor en lugar de duplicar). 400 si la clave
// o el valor están fuera de límites o si la clave es de empresa en una
// cuenta persona; si falla, nada se persiste.
// Propósito: valida clave+valor+visibilidad y persiste el par normalizado.
// Falla con 400 ante dato inválido; si falla, nada se persiste.
export async function guardarAtributo(
	userId: string,
	claveCruda: unknown,
	raw: { valor?: unknown; visible?: unknown }
): Promise<Atributo> {
	let clave: string;
	try {
		if (typeof claveCruda !== 'string') throw new ErrorCampo('clave', 'de 1 a 30 caracteres');
		clave = chequearClaveMapa(claveCruda);
	} catch (e) {
		campo400(e);
	}
	if (typeof raw.valor !== 'string')
		throw new HTTPException(400, { message: 'Datos inválidos: valor: texto requerido' });
	const valor = raw.valor.trim();
	const rv = v.safeParse(ValorAtributoSchema, valor);
	if (!rv.success)
		throw new HTTPException(400, { message: `Datos inválidos: valor: ${rv.issues[0]?.message ?? 'valor inválido'}` });
	if (raw.visible !== undefined && typeof raw.visible !== 'boolean')
		throw new HTTPException(400, { message: 'Datos inválidos: visible: booleano requerido' });
	const visible = (raw.visible as boolean | undefined) ?? true;
	const db = orm();
	const me = await db.select({ tipo: users.tipoCuenta }).from(users).where(eq(users.id, userId)).limit(1);
	const tipo = (me[0]?.tipo as string | undefined) ?? 'persona';
	if ((CLAVES_EMPRESA as readonly string[]).includes(clave!) || clave! === 'dirección')
		if (tipo !== 'empresa')
			throw new HTTPException(400, { message: `Datos inválidos: atributos: la clave '${clave}' es solo para cuentas empresa` });
	const existentes = await db.select({ clave: userAtributos.clave }).from(userAtributos).where(eq(userAtributos.userId, userId));
	if (!existentes.some((f) => f.clave === clave) && existentes.length >= ATRIBUTO_LIMITS.set.max)
		throw new HTTPException(400, { message: `Datos inválidos: atributos: máximo ${ATRIBUTO_LIMITS.set.max} por usuario` });
	const ya = existentes.some((f) => f.clave === clave);
	if (ya)
		await db.update(userAtributos).set({ valor, visible }).where(and(eq(userAtributos.userId, userId), eq(userAtributos.clave, clave!)));
	else await db.insert(userAtributos).values({ userId, clave: clave!, valor, visible });
	return { clave: clave!, valor, visible };
}

// PERF-04: baja idempotente por clave (inexistente → 200 sin error).
// Propósito: quitar un par sin que repetir el borrado falle.
// Falla con 400 si la clave es inválida; nunca con 404.
export async function quitarAtributo(userId: string, claveCruda: unknown): Promise<{ ok: true }> {
	let clave: string;
	try {
		if (typeof claveCruda !== 'string') throw new ErrorCampo('clave', 'de 1 a 30 caracteres');
		clave = chequearClaveMapa(claveCruda);
	} catch (e) {
		campo400(e);
	}
	await orm().delete(userAtributos).where(and(eq(userAtributos.userId, userId), eq(userAtributos.clave, clave!)));
	return { ok: true };
}

// PERF-05: cambia solo el flag visible de un atributo propio (inexistente → 404).
// Propósito: ocultar/mostrar sin reenviar el valor.
// Falla con 404 si la clave no existe; con 400 si visible no es booleano.
export async function cambiarVisibilidadAtributo(
	userId: string,
	claveCruda: unknown,
	visible: unknown
): Promise<Atributo> {
	let clave: string;
	try {
		if (typeof claveCruda !== 'string') throw new ErrorCampo('clave', 'de 1 a 30 caracteres');
		clave = chequearClaveMapa(claveCruda);
	} catch (e) {
		campo400(e);
	}
	if (typeof visible !== 'boolean')
		throw new HTTPException(400, { message: 'Datos inválidos: visible: booleano requerido' });
	const filas = await orm()
		.select({ clave: userAtributos.clave, valor: userAtributos.valor })
		.from(userAtributos)
		.where(and(eq(userAtributos.userId, userId), eq(userAtributos.clave, clave!)))
		.limit(1);
	const ya = filas[0];
	if (!ya) throw new HTTPException(404, { message: 'No encontrado' });
	await orm().update(userAtributos).set({ visible }).where(and(eq(userAtributos.userId, userId), eq(userAtributos.clave, clave!)));
	return { clave: clave!, valor: ya.valor, visible };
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
