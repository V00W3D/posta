// TYPE: Functional
// ROLE: Búsqueda única de postas (feed, mapa/buscar, guardados, perfiles).
// RESPONSIBILITY: Filtrar postas vigentes+visibles con orden y paginado por lote.
// MAIN OPERATION: buscarPostas aplica filtros, ordena y enriquece sin N+1 (la usa GET /feed).

import { and, asc, desc, eq, gte, ilike, inArray, lte, or, sql } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import {
	categorias,
	grupos,
	postaInteracciones,
	postas,
	userAtributos,
	users
} from '../../../schema.ts';
import { baseFeedFilas, extrasDelFeed, normalizarFilaExport, postaJson, vigente, type PostaRow } from './store.ts';
import { visiblePara } from '../../privacidad/visibilidad.ts';
import { enriquecerSocial } from './adhesiones.ts';
import { guardadasDe, TIPO_GUARDADO } from './interacciones.ts';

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
	orden?: 'nuevas' | 'vencen-pronto' | 'vencen_pronto';
	guardadasPor?: string | null;
	origen?: 'siguiendo' | null;
}

// Propósito: una sola consulta de listado para feed, mapa/buscar, guardados y
// perfiles. Solo vigentes+no borradas; SOC-02: excluye autores bloqueados o
// silenciados por el visor. Lote sin N+1. SOC-04: origen=siguiendo limita a
// autores seguidos (sigue/aceptado) o postas de grupos donde soy miembro
// activo; sin visor devuelve vacío (el frontend invita a login). La
// visibilidad (PRIV-01) y la exclusión de silenciados/bloqueados se aplican
// igual que en el feed global.
export async function buscarPostas(
	filtros: FiltrosPostas,
	visor: string | null,
	limit: number,
	offset: number
): Promise<{ filas: Record<string, unknown>[]; total: string }> {
	const conds = [vigente(), visiblePara(visor)];
	if (filtros?.origen === 'siguiendo') {
		if (!visor) return { filas: [], total: '0' };
		const v = sql`${visor}::uuid`;
		conds.push(
			sql`(EXISTS (SELECT 1 FROM "vinculos" WHERE "vinculos"."origen_id" = ${v} AND "vinculos"."destino_id" = "postas"."author_id" AND "vinculos"."tipo" = 'sigue' AND "vinculos"."estado" = 'aceptado') OR ("postas"."grupo_id" IS NOT NULL AND EXISTS (SELECT 1 FROM "grupo_miembros" WHERE "grupo_miembros"."grupo_id" = "postas"."grupo_id" AND "grupo_miembros"."user_id" = ${v} AND "grupo_miembros"."estado" = 'activo')))`
		);
	}
	if (visor) {
		const { bloqueadosCon, silenciadosDe } = await import('../../social/vinculos.ts');
		const [b, s] = await Promise.all([bloqueadosCon(visor), silenciadosDe(visor)]);
		const excl = new Set([...b, ...s]);
		if (excl.size > 0) {
			const ids = [...excl].map((id) => sql`${id}::uuid`);
			conds.push(sql`${postas.authorId} NOT IN (${sql.join(ids, sql`, `)})`);
		}
	}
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
	if (f.guardadasPor)
		q = q.innerJoin(
			postaInteracciones,
			and(
				eq(postaInteracciones.postaId, postas.id),
				eq(postaInteracciones.tipo, TIPO_GUARDADO)
			)
		) as typeof q;
	// Filtro por atributo visible del autor: EXISTS sobre user_atributos.
	const tieneFiltroAtributo = !!(f.atributoClave?.trim());
	const ordenVencen = f.orden === 'vencen-pronto' || f.orden === 'vencen_pronto';
	const ordenSql =
		f.guardadasPor
			? sql`"posta_interacciones"."created_at" DESC`
			: ordenVencen
				? sql`"postas"."expires_at" ASC NULLS LAST, "postas"."created_at" DESC`
				: sql`"postas"."created_at" DESC`;
	const condsFinal = [filtro];
	if (f.guardadasPor) condsFinal.push(eq(postaInteracciones.userId, f.guardadasPor));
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
			.innerJoin(
				postaInteracciones,
				and(
					eq(postaInteracciones.postaId, postas.id),
					eq(postaInteracciones.tipo, TIPO_GUARDADO)
				)
			)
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
	const [extras, social, guardadasSet] = await Promise.all([
		extrasDelFeed(ids),
		enriquecerSocial(normalizadas as unknown as Parameters<typeof enriquecerSocial>[0], visor),
		visor && ids.length ? guardadasDe(visor, ids) : Promise.resolve(new Set<string>())
	]);
	void asc;
	void userAtributos;
	// POST-06: n_guardados solo lo ve el autor; al resto se le oculta (0).
	// Guardar no avisa al autor: acá no hay notificación alguna.
	return {
		filas: normalizadas.map((r) => {
			const row = r as PostaRow;
			const ex = { ...(extras[row.id] ?? {}) };
			if (visor !== (row as unknown as Record<string, unknown>).author_id) ex.n_guardados = 0;
			return {
				...postaJson(row),
				...ex,
				...(social[row.id] ?? {}),
				guardada: visor ? guardadasSet.has(row.id) : false
			};
		}),
		total
	};
}
