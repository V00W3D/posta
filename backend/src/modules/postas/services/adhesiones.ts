// TYPE: Functional
// ROLE: Adhesiones tipificadas por categoría (verbos por posta, sin likes genéricos).
// RESPONSIBILITY: Adherir/quitar idempotentes y agregar conteos, mías y vive_en por lote.
// MAIN OPERATION: adherir inserta si falta; conteosDe agrega por lote; miasDe lista las propias.

import { and, eq, inArray, sql } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { postaAdhesiones, userAtributos } from '../../../schema.ts';

export const TIPOS_ADHESION = [
	'me_sumo',
	'voy',
	'confirmo',
	'ya_paso',
	'puedo_ayudar',
	'difundir',
	'lo_vi',
	'lo_tengo',
	'pedir_turno',
	'recomendar',
	'ofrecer',
	'interesa',
	'preguntar'
] as const;

export type TipoAdhesion = (typeof TIPOS_ADHESION)[number];

export function esTipoAdhesion(t: unknown): t is TipoAdhesion {
	return typeof t === 'string' && (TIPOS_ADHESION as readonly string[]).includes(t);
}

// monto solo tiene sentido con ofrecer: en otro tipo se ignora (queda NULL).
function montoPara(tipo: string, monto: unknown): string | null {
	if (tipo !== 'ofrecer' || monto === undefined || monto === null) return null;
	const s = String(monto).trim();
	if (!s) return null;
	if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
	return s;
}

// Adhiere idempotente: si ya está devuelve false (200), si no true (201).
export async function adherir(
	userId: string,
	postaId: string,
	tipo: TipoAdhesion,
	monto?: unknown
): Promise<boolean> {
	const existe = await orm()
		.select({ id: postaAdhesiones.id })
		.from(postaAdhesiones)
		.where(
			and(
				eq(postaAdhesiones.userId, userId),
				eq(postaAdhesiones.postaId, postaId),
				eq(postaAdhesiones.tipo, tipo)
			)
		)
		.limit(1);
	if (existe[0]) return false;
	await orm()
		.insert(postaAdhesiones)
		.values({ userId, postaId, tipo, monto: montoPara(tipo, monto) } as never)
		.onConflictDoNothing();
	return true;
}

// Quita idempotente: siempre 204 aunque no existiera.
export async function quitarAdhesion(
	userId: string,
	postaId: string,
	tipo: string
): Promise<void> {
	await orm()
		.delete(postaAdhesiones)
		.where(
			and(
				eq(postaAdhesiones.userId, userId),
				eq(postaAdhesiones.postaId, postaId),
				eq(postaAdhesiones.tipo, tipo)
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
			postaId: postaAdhesiones.postaId,
			tipo: postaAdhesiones.tipo,
			total: sql<string>`COUNT(*)`.as('total')
		})
		.from(postaAdhesiones)
		.where(inArray(postaAdhesiones.postaId, ids))
		.groupBy(postaAdhesiones.postaId, postaAdhesiones.tipo);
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
		.select({ postaId: postaAdhesiones.postaId, tipo: postaAdhesiones.tipo })
		.from(postaAdhesiones)
		.where(and(eq(postaAdhesiones.userId, userId), inArray(postaAdhesiones.postaId, ids)));
	for (const f of filas) out[f.postaId]!.push(f.tipo);
	return out;
}

// vive_en visible por lote: {authorId: valor|null} (una sola query, sin N+1).
export async function viveEnDe(ids: string[]): Promise<Record<string, string | null>> {
	const out: Record<string, string | null> = {};
	for (const id of ids) out[id] = null;
	if (!ids.length) return out;
	const filas = await orm()
		.select({ userId: userAtributos.userId, valor: userAtributos.valor })
		.from(userAtributos)
		.where(
			and(
				inArray(userAtributos.userId, ids),
				eq(userAtributos.clave, 'vive_en'),
				eq(userAtributos.visible, true)
			)
		);
	for (const f of filas) out[f.userId] = f.valor;
	return out;
}

// Enriquece filas del feed con adhesiones, mías y vive_en (todo por lote, sin N+1).
export async function enriquecerSocial(
	filas: Array<{ id: string; author_id: string }>,
	userId: string | null
): Promise<Record<string, Record<string, unknown>>> {
	const ids = filas.map((f) => f.id);
	const [conteos, mias, vive] = await Promise.all([
		conteosDe(ids),
		userId ? miasDe(userId, ids) : Promise.resolve({} as Record<string, string[]>),
		viveEnDe([...new Set(filas.map((f) => f.author_id))])
	]);
	const out: Record<string, Record<string, unknown>> = {};
	for (const f of filas) {
		out[f.id] = {
			adhesiones: conteos[f.id] ?? {},
			mis_adhesiones: userId ? (mias[f.id] ?? []) : [],
			author_vive_en: vive[f.author_id] ?? null
		};
	}
	return out;
}
