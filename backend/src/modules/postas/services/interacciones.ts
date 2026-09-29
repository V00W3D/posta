// TYPE: Functional
// ROLE: Interacciones usuario–posta en tabla única (guardar, adherir, reaccionar).
// RESPONSIBILITY: Interactuar/desinteractuar idempotentes y conteos agrupados por tipo.
// MAIN OPERATION: interactuar inserta si falta; desinteractuar borra si existe; conteosDe agrupa por tipo.

import { and, eq, inArray, sql } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { postaInteracciones, type TipoInteraccion } from '../../../schema.ts';
import { TIPOS_ADHESION, type TipoAdhesion } from './adhesiones.ts';

export { TIPOS_ADHESION, type TipoAdhesion };

// Propósito: un solo vocabulario para guardar/adherir/reaccionar; el tipo
// distingue la intención y el único (posta, usuario, tipo) la idempotencia.
// Si falla, la fila no existe y el conteo no la incluye.
export const TIPO_GUARDADO = 'guardado' as const;

export function tipoGuardado(): TipoInteraccion {
	return TIPO_GUARDADO;
}

export function tipoAdhesion(tipo: TipoAdhesion): TipoInteraccion {
	return `adhesion:${tipo}`;
}

export function tipoReaccion(tipo: string): TipoInteraccion {
	return `reaccion:${tipo}`;
}

// monto solo tiene sentido con ofrecer: en otro tipo se ignora (queda NULL).
function montoPara(tipo: TipoInteraccion, monto: unknown): string | null {
	if (tipo !== 'adhesion:ofrecer' || monto === undefined || monto === null) return null;
	const s = String(monto).trim();
	if (!s) return null;
	if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
	if (Number(s) <= 0) return null;
	return s;
}

// Interactúa idempotente: si ya está devuelve false, si no true.
// No tira ante reintentos: el único (posta, usuario, tipo) lo garantiza.
export async function interactuar(
	postaId: string,
	userId: string,
	tipo: TipoInteraccion,
	monto?: unknown
): Promise<boolean> {
	const existe = await orm()
		.select({ id: postaInteracciones.id })
		.from(postaInteracciones)
		.where(
			and(
				eq(postaInteracciones.postaId, postaId),
				eq(postaInteracciones.userId, userId),
				eq(postaInteracciones.tipo, tipo)
			)
		)
		.limit(1);
	if (existe[0]) return false;
	await orm()
		.insert(postaInteracciones)
		.values({ postaId, userId, tipo, monto: montoPara(tipo, monto) } as never)
		.onConflictDoNothing();
	return true;
}

// Desinteractúa idempotente: siempre resuelve aunque no existiera.
export async function desinteractuar(
	postaId: string,
	userId: string,
	tipo: TipoInteraccion
): Promise<void> {
	await orm()
		.delete(postaInteracciones)
		.where(
			and(
				eq(postaInteracciones.postaId, postaId),
				eq(postaInteracciones.userId, userId),
				eq(postaInteracciones.tipo, tipo)
			)
		);
}

// Conteos por lote: {postaId: {tipo: count}} (un solo GROUP BY, sin N+1).
export async function conteosDe(ids: string[]): Promise<Record<string, Record<string, number>>> {
	const out: Record<string, Record<string, number>> = {};
	for (const id of ids) out[id] = {};
	if (!ids.length) return out;
	const filas = await orm()
		.select({
			postaId: postaInteracciones.postaId,
			tipo: postaInteracciones.tipo,
			total: sql<string>`COUNT(*)`.as('total')
		})
		.from(postaInteracciones)
		.where(inArray(postaInteracciones.postaId, ids))
		.groupBy(postaInteracciones.postaId, postaInteracciones.tipo);
	for (const f of filas) out[f.postaId]![f.tipo] = Number(f.total);
	return out;
}

// Tipos propios por lote: {postaId: [tipos]} (una sola query, sin N+1).
export async function miasDe(
	userId: string,
	ids: string[]
): Promise<Record<string, string[]>> {
	const out: Record<string, string[]> = {};
	for (const id of ids) out[id] = [];
	if (!ids.length) return out;
	const filas = await orm()
		.select({ postaId: postaInteracciones.postaId, tipo: postaInteracciones.tipo })
		.from(postaInteracciones)
		.where(and(eq(postaInteracciones.userId, userId), inArray(postaInteracciones.postaId, ids)));
	for (const f of filas) out[f.postaId]!.push(f.tipo);
	return out;
}

// Postas guardadas por lote: {postaId: true} (una sola query, sin N+1).
export async function guardadasDe(
	userId: string,
	ids: string[]
): Promise<Set<string>> {
	if (!userId || !ids.length) return new Set();
	const filas = await orm()
		.select({ postaId: postaInteracciones.postaId })
		.from(postaInteracciones)
		.where(
			and(
				eq(postaInteracciones.userId, userId),
				eq(postaInteracciones.tipo, TIPO_GUARDADO),
				inArray(postaInteracciones.postaId, ids)
			)
		);
	return new Set(filas.map((f) => f.postaId));
}
