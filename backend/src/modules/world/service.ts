// TYPE: Functional
// ROLE: Terrenos de la ciudad: slot determinista por orden de creación + consultas.
// RESPONSIBILITY: Derivar el plot de cada usuario y listar la ciudad con conteo de postas.
// MAIN OPERATION: plotDe convierte un índice en coordenadas; ciudad lista usuarios con su plot.

import { asc, eq, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../config/pgsql.ts';
import { postas, users } from '../../schema.ts';
import { visiblesPorUsuario, type Atributo } from './atributos.ts';

// Ancho fijo de la grilla: el enésimo usuario (0-based, por created_at) va al slot enésimo.
export const COLUMNAS_CIUDAD = 32;

// Deriva el plot determinista de un índice (puro, sin colisiones: cada índice da un par único).
export function plotDe(indice: number): { x: number; y: number } {
	const i = Math.max(0, Math.floor(indice));
	return { x: i % COLUMNAS_CIUDAD, y: Math.floor(i / COLUMNAS_CIUDAD) };
}

export interface Parcela {
	username: string;
	terreno_nombre: string;
	foto_url: string | null;
	bio: string | null;
	plot: { x: number; y: number };
	n_postas: number;
	atributos: Array<{ clave: string; valor: string }>;
}

// Ciudad ordenada por creación: el índice en ese orden define el plot.
// Suma campo aditivo atributos (solo visibles) para agrupar sin N requests.
export async function ciudad(): Promise<Parcela[]> {
	const filas = await orm()
		.select({
			username: users.username,
			terrenoNombre: users.terrenoNombre,
			fotoUrl: users.fotoUrl,
			bio: users.bio,
			id: users.id
		})
		.from(users)
		.where(eq(users.deleted, false))
		.orderBy(asc(users.createdAt), asc(users.username));
	const conteos = await orm()
		.select({ authorId: postas.authorId, n: sql<string>`COUNT(*)`.as('n') })
		.from(postas)
		.where(eq(postas.deleted, false))
		.groupBy(postas.authorId);
	const porAutor = new Map(conteos.map((c) => [c.authorId, Number(c.n)]));
	const visibles = await visiblesPorUsuario(filas.map((f) => f.id));
	const sinVisible = (a: Atributo): { clave: string; valor: string } => ({ clave: a.clave, valor: a.valor });
	return filas.map((f, i) => ({
		username: f.username,
		terreno_nombre: f.terrenoNombre ?? f.username,
		foto_url: f.fotoUrl ?? null,
		bio: f.bio ?? null,
		plot: plotDe(i),
		n_postas: porAutor.get(f.id) ?? 0,
		atributos: (visibles.get(f.id) ?? []).map(sinVisible)
	}));
}

/** Renombra el terreno propio (3–30 chars, ya trimmeado). */
export function validarTerreno(nombre: string): string {
	const v = nombre.trim();
	if (v.length < 3 || v.length > 30)
		throw new HTTPException(400, {
			message: 'Datos inválidos: terreno_nombre: de 3 a 30 caracteres'
		});
	return v;
}

/** Valida la foto de perfil: vacía/null la borra; si hay algo debe ser
 *  URL http/https absoluta (espejo de urlSegura+validateFoto del frontend).
 *  Caso previsible → 400 con mensaje, no caída. */
export function validarFotoUrl(raw: unknown): string | null {
	if (raw === null || raw === undefined) return null;
	if (typeof raw !== 'string')
		throw new HTTPException(400, { message: 'Datos inválidos: foto_url: tiene que ser una URL http/https' });
	const v = raw.trim();
	if (!v) return null;
	if (v.length > 500)
		throw new HTTPException(400, { message: 'Datos inválidos: foto_url: como mucho 500 caracteres' });
	const baja = v.toLowerCase();
	if (baja.startsWith('javascript:') || baja.startsWith('data:') || baja.startsWith('vbscript:'))
		throw new HTTPException(400, { message: 'Datos inválidos: foto_url: tiene que ser una URL http/https' });
	let u: URL;
	try {
		u = new URL(v);
	} catch {
		throw new HTTPException(400, { message: 'Datos inválidos: foto_url: tiene que ser una URL http/https' });
	}
	if (u.protocol !== 'http:' && u.protocol !== 'https:')
		throw new HTTPException(400, { message: 'Datos inválidos: foto_url: tiene que ser una URL http/https' });
	return v;
}

/** Valida la bio: vacía/null la borra; si hay algo, 1–160 chars ya trimmeado.
 *  Caso previsible → 400 con mensaje, no caída. */
export function validarBio(raw: unknown): string | null {
	if (raw === null || raw === undefined) return null;
	if (typeof raw !== 'string')
		throw new HTTPException(400, { message: 'Datos inválidos: bio: tiene que ser un texto' });
	const v = raw.trim();
	if (!v) return null;
	if (v.length > 160)
		throw new HTTPException(400, { message: 'Datos inválidos: bio: como mucho 160 caracteres' });
	return v;
}
