// TYPE: Functional
// ROLE: Parcelas de la ciudad persistentes + consultas.
// RESPONSIBILITY: Leer la ciudad desde la tabla parcelas y listar con conteo de postas.
// MAIN OPERATION: ciudad lista ocupantes con su parcela persistente; plotDe solo backfill.

import { asc, eq, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../config/pgsql.ts';
import { parcelas, postas, users } from '../../schema.ts';
import { visiblesPorUsuario, type Atributo } from './atributos.ts';

// Ancho histórico de la grilla (solo backfill de la migración 0003; ya no es
// fuente de verdad: la ciudad se lee de la tabla parcelas, sin ancho fijo).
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

// Ciudad desde parcelas persistentes: nadie se mueve ante altas/bajas ajenas.
// Reusa la proyección pública (foto, bio, visibles) sin copiar el select.
export async function ciudad(): Promise<Parcela[]> {
	const filas = await orm()
		.select({
			username: users.username,
			fotoUrl: users.fotoUrl,
			bio: users.bio,
			id: users.id,
			x: parcelas.x,
			y: parcelas.y
		})
		.from(parcelas)
		.innerJoin(users, eq(users.id, parcelas.ocupanteId))
		.where(eq(users.deleted, false))
		.orderBy(asc(parcelas.y), asc(parcelas.x));
	const conteos = await orm()
		.select({ authorId: postas.authorId, n: sql<string>`COUNT(*)`.as('n') })
		.from(postas)
		.where(eq(postas.deleted, false))
		.groupBy(postas.authorId);
	const porAutor = new Map(conteos.map((c) => [c.authorId, Number(c.n)]));
	const visibles = await visiblesPorUsuario(filas.map((f) => f.id));
	const sinVisible = (a: Atributo): { clave: string; valor: string } => ({ clave: a.clave, valor: a.valor });
	return filas.map((f) => ({
		username: f.username,
		foto_url: f.fotoUrl ?? null,
		bio: f.bio ?? null,
		plot: { x: f.x, y: f.y },
		n_postas: porAutor.get(f.id) ?? 0,
		atributos: (visibles.get(f.id) ?? []).map(sinVisible)
	}));
}
