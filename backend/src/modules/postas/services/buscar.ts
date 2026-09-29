// TYPE: Functional
// ROLE: Búsqueda única de postas (feed, mapa/buscar, guardados, perfiles).
// RESPONSIBILITY: Filtrar postas vigentes+visibles con orden y paginado por lote.
// MAIN OPERATION: buscarPostas aplica filtros, ordena y enriquece sin N+1 (la usa GET /feed).

import { and, asc, desc, eq, gte, ilike, inArray, lte, or, sql } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import {
	categorias,
	grupos,
	postaGuardados,
	postas,
	userAtributos,
	users
} from '../../../schema.ts';
import { baseFeedFilas, extrasDelFeed, normalizarFilaExport, postaJson, vigente, type PostaRow } from './store.ts';
import { enriquecerSocial } from './adhesiones.ts';

export interface FiltrosPostas {
	texto?: string | null;
	categorias?: string[];
	zona?: string | null;
	autor?: string | null;
	grupo?: string | null;
	desde?: string | null;
	hasta?: string | null;
	atributoClave?: string | null;
	atributoValor?: string | null;
	orden?: 'nuevas' | 'vencen-pronto';
	guardadasPor?: string | null;
}

// Propósito: una sola consulta de listado para feed, mapa/buscar, guardados y
// perfiles. Solo vigentes+no borradas; PRIV-01 inexistente: sin filtro extra
// de visibilidad (comentario, no código especulativo). Lote sin N+1.
export async function buscarPostas(
	filtros: FiltrosPostas,
	visor: string | null,
	limit: number,
	offset: number
): Promise<{ filas: Record<string, unknown>[]; total: string }> {
	const conds = [vigente()];
	const f = filtros ?? {};
	if (f.zona) conds.push(eq(postas.zone, f.zona));
	if (f.categorias?.length) conds.push(inArray(categorias.slug, f.categorias));
	if (f.autor) conds.push(sql`lower(${users.username}) = lower(${f.autor})`);
	if (f.grupo) conds.push(sql`(lower(${grupos.slug}) = lower(${f.grupo}))`);
	if (f.desde) {
		const d = new Date(f.desde);
		if (!Number.isNaN(d.getTime())) conds.push(gte(postas.createdAt, d));
	}
	if (f.hasta) {
		const d = new Date(f.hasta);
		if (!Number.isNaN(d.getTime())) conds.push(lte(postas.createdAt, d));
	}
	if (f.texto) {
		const q = `%${f.texto.trim()}%`;
		conds.push(
			or(
				ilike(postas.titulo, q),
				ilike(postas.cuerpo, q),
				ilike(users.username, q),
				ilike(users.bio, q)
			)!
		);
	}
	const filtro = and(...conds)!;
	let q = baseFeedFilas();
	if (f.guardadasPor) q = q.innerJoin(postaGuardados, eq(postaGuardados.postaId, postas.id)) as typeof q;
	// Filtro por atributo visible del autor: EXISTS sobre user_atributos.
	const tieneFiltroAtributo = !!(f.atributoClave?.trim());
	const ordenVencen = f.orden === 'vencen-pronto';
	const ordenSql =
		ordenVencen
			? sql`"postas"."expires_at" ASC NULLS LAST, "postas"."created_at" DESC`
			: sql`"postas"."created_at" DESC`;
	const condsFinal = [filtro];
	if (f.guardadasPor) condsFinal.push(eq(postaGuardados.userId, f.guardadasPor));
	if (tieneFiltroAtributo) {
		const clave = f.atributoClave!.trim().toLowerCase();
		const valor = f.atributoValor?.trim();
		condsFinal.push(
			sql`EXISTS (SELECT 1 FROM "user_atributos" WHERE "user_atributos"."user_id" = "postas"."author_id" AND lower("user_atributos"."clave") = lower(${clave}) AND "user_atributos"."visible" = true${valor ? sql` AND "user_atributos"."valor" ILIKE ${'%' + valor + '%'}` : sql``})`
		);
	}
	const filas = await q
		.where(and(...condsFinal)!)
		.orderBy(ordenSql)
		.limit(limit)
		.offset(offset);
	// Total con los mismos filtros (joins espejo de la consulta principal).
	let total = '0';
	if (f.guardadasPor) {
		const c = await orm()
			.select({ total: sql<string>`COUNT(*)`.as('total') })
			.from(postas)
			.innerJoin(postaGuardados, eq(postaGuardados.postaId, postas.id))
			.innerJoin(users, eq(users.id, postas.authorId))
			.innerJoin(categorias, eq(categorias.id, postas.categoriaId))
			.leftJoin(grupos, eq(grupos.id, postas.grupoId))
			.where(and(...condsFinal)!);
		total = String(c[0]?.total ?? '0');
	} else if (tieneFiltroAtributo) {
		const c = await orm()
			.select({ total: sql<string>`COUNT(*)`.as('total') })
			.from(postas)
			.innerJoin(users, eq(users.id, postas.authorId))
			.innerJoin(categorias, eq(categorias.id, postas.categoriaId))
			.leftJoin(grupos, eq(grupos.id, postas.grupoId))
			.where(and(...condsFinal)!);
		total = String(c[0]?.total ?? '0');
	} else {
		const c = await orm()
			.select({ total: sql<string>`COUNT(*)`.as('total') })
			.from(postas)
			.innerJoin(users, eq(users.id, postas.authorId))
			.innerJoin(categorias, eq(categorias.id, postas.categoriaId))
			.leftJoin(grupos, eq(grupos.id, postas.grupoId))
			.where(and(...conds)!);
		total = String(c[0]?.total ?? '0');
	}
	const normalizadas = (filas as Record<string, unknown>[]).map((r) => normalizarFilaExport(r));
	const ids = normalizadas.map((r) => (r as PostaRow).id);
	const [extras, social, guardadas] = await Promise.all([
		extrasDelFeed(ids),
		enriquecerSocial(normalizadas as unknown as Parameters<typeof enriquecerSocial>[0], visor),
		visor && ids.length
			? orm()
					.select({ postaId: postaGuardados.postaId })
					.from(postaGuardados)
					.where(and(eq(postaGuardados.userId, visor), inArray(postaGuardados.postaId, ids)))
			: Promise.resolve([] as Array<{ postaId: string }>)
	]);
	const guardadasSet = new Set((guardadas as Array<{ postaId: string }>).map((g) => g.postaId));
	void asc;
	void userAtributos;
	return {
		filas: normalizadas.map((r) => ({
			...postaJson(r as PostaRow),
			...(extras[(r as PostaRow).id] ?? {}),
			...(social[(r as PostaRow).id] ?? {}),
			guardada: visor ? guardadasSet.has((r as PostaRow).id) : false
		})),
		total
	};
}
