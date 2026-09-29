// TYPE: Functional
// ROLE: Parcelas de la ciudad: slot determinista por orden de creación + consultas.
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
	foto_url: string | null;
	bio: string | null;
	plot: { x: number; y: number };
	n_postas: number;
	atributos: Array<{ clave: string; valor: string }>;
}

export interface PerfilPublico {
	username: string;
	foto_url: string | null;
	bio: string | null;
	tipo_cuenta: string;
	email_verificado: boolean;
	telefono_verificado: boolean;
	atributos: Array<{ clave: string; valor: string }>;
}

// Propósito: única fuente del perfil público (perfil, tarjeta del mapa y
// listado la usan). Busca case-insensitive, excluye borradas y jamás expone
// email/teléfono/sexo/ocultos. PRIV-01 no existe: sin filtro extra (comentario).
export async function perfilPublicoDe(username: string): Promise<PerfilPublico> {
	const db = orm();
	const u = await db
		.select({
			id: users.id,
			username: users.username,
			fotoUrl: users.fotoUrl,
			bio: users.bio,
			tipoCuenta: users.tipoCuenta,
			vemail: users.vemail,
			vphone: users.vphone
		})
		.from(users)
		.where(sql`lower(${users.username}) = lower(${username}) AND ${users.deleted} = false`)
		.limit(1);
	const row = u[0];
	if (!row) throw new HTTPException(404, { message: 'No encontrado' });
	const visibles = await visiblesPorUsuario([row.id]);
	return {
		username: row.username,
		foto_url: row.fotoUrl ?? null,
		bio: row.bio ?? null,
		tipo_cuenta: row.tipoCuenta ?? 'persona',
		email_verificado: row.vemail != null,
		telefono_verificado: row.vphone != null,
		atributos: (visibles.get(row.id) ?? []).map((a) => ({ clave: a.clave, valor: a.valor }))
	};
}

// Ciudad ordenada por creación: el índice en ese orden define el plot.
// Reusa la proyección pública (foto, bio, visibles) sin copiar el select.
export async function ciudad(): Promise<Parcela[]> {
	const filas = await orm()
		.select({
			username: users.username,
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
		foto_url: f.fotoUrl ?? null,
		bio: f.bio ?? null,
		plot: plotDe(i),
		n_postas: porAutor.get(f.id) ?? 0,
		atributos: (visibles.get(f.id) ?? []).map(sinVisible)
	}));
}
