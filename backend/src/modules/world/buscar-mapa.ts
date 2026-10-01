// TYPE: Functional
// ROLE: Búsqueda del mapa agrupada por ocupante (caja).
// RESPONSIBILITY: Servir GET /mapa/buscar con buscarPostas y agrupar por autor.
// MAIN OPERATION: mapaBuscarHandler filtra, agrupa por ocupante y pagina.

import * as v from 'valibot';
import { and, eq, sql } from 'drizzle-orm';
import { orm } from '../../config/pgsql.ts';
import { grupos, parcelas, users } from '../../schema.ts';
import { buscarPostas } from '../postas/services/buscar.ts';
import { usuarioOpcional } from '../auth/guard.ts';
import { handler, EntradasPaginacion, paginacion, paginado } from '../../utils/handlers.ts';
import { ATRIBUTO_LIMITS, BUSQUEDA_LIMITS, CUENTA_LIMITS } from 'posta-shared';

// Propósito: mismos filtros que el feed pero agrupados por caja.
// Qué falla si: el username directo no aparece. Efecto: incluye ocupante exacto.
const MapaBuscarQuery = v.object({
	...EntradasPaginacion,
	q: v.optional(v.pipe(v.string(), v.maxLength(BUSQUEDA_LIMITS.q.max, 'q: hasta 80 caracteres'))),
	attr: v.optional(v.pipe(v.string(), v.maxLength(ATRIBUTO_LIMITS.clave.max + 1 + ATRIBUTO_LIMITS.valor.max, 'attr: formato clave:valor'))),
	clave: v.optional(v.pipe(v.string(), v.maxLength(ATRIBUTO_LIMITS.clave.max, 'clave: hasta 30'))),
	valor: v.optional(v.pipe(v.string(), v.maxLength(ATRIBUTO_LIMITS.valor.max, 'valor: hasta 30'))),
	categoria: v.optional(v.string()),
	zona: v.optional(v.string())
});

interface FilaPosta {
	id: string;
	titulo: string;
	author_id: string;
	author_username: string;
}

export const mapaBuscarHandler = handler({
	query: MapaBuscarQuery,
	handler: async (c, { query }) => {
		const { limit, offset } = paginacion(query, 'feed');
		const texto = (query.q ?? '').trim() || null;
		// Card MAPA-04: attr=clave:valor (forma canónica); clave+valor quedan como alias.
		let clave = (query.clave ?? '').trim() || null;
		let valor = (query.valor ?? '').trim() || null;
		const crudoAttr = (query.attr ?? '').trim();
		if (crudoAttr) {
			const idx = crudoAttr.indexOf(':');
			if (idx <= 0) {
				const { HTTPException } = await import('hono/http-exception');
				throw new HTTPException(400, {
					message: 'Datos inválidos: attr: formato clave:valor',
					cause: { field: 'attr' }
				});
			}
			clave = crudoAttr.slice(0, idx).trim() || null;
			valor = crudoAttr.slice(idx + 1).trim() || null;
			if (!clave || clave.length > ATRIBUTO_LIMITS.clave.max || (valor && valor.length > ATRIBUTO_LIMITS.valor.max)) {
				const { HTTPException } = await import('hono/http-exception');
				throw new HTTPException(400, {
					message: 'Datos inválidos: attr: formato clave:valor',
					cause: { field: 'attr' }
				});
			}
		}
		const slugs = (query.categoria ?? '')
			.split(',')
			.map((s) => s.trim())
			.filter((s) => s.length > 0 && s.length <= BUSQUEDA_LIMITS.slugCategoria.max);
		const me = await usuarioOpcional(c);
		const { filas, total } = await buscarPostas(
			{
				texto,
				categorias: slugs,
				zona: (query.zona ?? '').trim() || null,
				atributoClave: clave,
				atributoValor: valor,
				orden: 'nuevas'
			},
			me?.userId ?? null,
			limit,
			offset
		);
		const lista = filas as unknown as FilaPosta[];
		// PRIV-02: aparece_en_busqueda=false saca la caja de los resultados (sin sacarla del mapa).
		// MAPA-04 CA-02: cuenta_privada=true (ajuste) oculta sus postas ante
		// terceros — solo la ve ella misma o un seguidor aceptado (igual que
		// puedeVer para publica+perfil privado). visiblePara no mira el ajuste.
		try {
			const { leerAjustesDe } = await import('../privacidad/ajustes.ts');
			const { esSeguidor } = await import('../privacidad/visibilidad.ts');
			const ajm = await leerAjustesDe([...new Set(lista.map((p) => p.author_id))]);
			const fuera = new Set([...ajm.entries()].filter(([, a]) => !a.aparece_en_busqueda).map(([id]) => id));
			for (const [id, a] of ajm.entries()) {
				if (!a.cuenta_privada || fuera.has(id)) continue;
				if (me?.userId === id) continue;
				if (me?.userId && (await esSeguidor(me.userId, id))) continue;
				fuera.add(id);
			}
			if (fuera.size > 0) for (let i = lista.length - 1; i >= 0; i--) if (fuera.has(lista[i]!.author_id)) lista.splice(i, 1);
		} catch { /* sin ajustes = aparece */ }
		const porAutor = new Map<string, FilaPosta[]>();
		for (const p of lista) {
			const g = porAutor.get(p.author_id);
			if (g) g.push(p);
			else porAutor.set(p.author_id, [p]);
		}
		const ids = [...porAutor.keys()];
		const plots = new Map<string, { x: number; y: number }>();
		if (ids.length > 0) {
			const inSql = sql.join(ids.map((id) => sql`${id}::uuid`), sql`, `);
			const filasP = await orm()
				.select({ ocupanteId: parcelas.ocupanteId, x: parcelas.x, y: parcelas.y })
				.from(parcelas)
				.where(and(eq(parcelas.estado, 'ocupada'), sql`${parcelas.ocupanteId} IN (${inSql})`));
			for (const f of filasP) {
				if (f.ocupanteId == null) continue;
				plots.set(f.ocupanteId, { x: f.x, y: f.y });
			}
		}
		type Grupo = { plot: { x: number; y: number } | null; ocupante: string; n_coincidencias: number; top_postas: Array<{ id: string; titulo: string }> };
		const resultados: Grupo[] = [...porAutor.entries()].map(([autorId, ps]) => ({
			plot: plots.get(autorId) ?? null,
			ocupante: ps[0]!.author_username,
			n_coincidencias: ps.length,
			top_postas: ps.slice(0, 3).map((p) => ({ id: p.id, titulo: p.titulo }))
		}));
		// Username directo: si q es un username (o slug de grupo) exacto y no
		// está entre los resultados, se agrega con 0 coincidencias y su plot.
		if (texto && new RegExp(`^[a-zA-Z0-9_.-]{${CUENTA_LIMITS.username.min},${CUENTA_LIMITS.username.max}}$`).test(texto)) {
			const ya = new Set(resultados.map((r) => r.ocupante.toLowerCase()));
			if (!ya.has(texto.toLowerCase())) {
				const [u] = await orm()
					.select({ id: users.id, username: users.username })
					.from(users)
					.where(sql`lower(${users.username}) = lower(${texto}) AND ${users.deleted} = false`)
					.limit(1);
				if (u) {
					let oculto = false;
					if (me?.userId && me.userId !== u.id) {
						const { bloqueadoEntre } = await import('../social/vinculos.ts');
						oculto = await bloqueadoEntre(me.userId, u.id);
					}
					// PRIV-02: username directo tampoco aparece si no quiere salir en la búsqueda (salvo sí mismo).
					// MAPA-04 CA-02: cuenta privada tampoco (salvo sí mismo o seguidor).
					if (!oculto && me?.userId !== u.id) {
						const { leerAjustes } = await import('../privacidad/ajustes.ts');
						const aj = await leerAjustes(u.id);
						oculto = !aj.aparece_en_busqueda;
						if (!oculto && aj.cuenta_privada && me?.userId) {
							const { esSeguidor } = await import('../privacidad/visibilidad.ts');
							oculto = !(await esSeguidor(me.userId, u.id));
						} else if (!oculto && aj.cuenta_privada) oculto = true;
					}
					if (!oculto) {
					const [par] = await orm()
						.select({ x: parcelas.x, y: parcelas.y })
						.from(parcelas)
						.where(and(eq(parcelas.ocupanteId, u.id), eq(parcelas.estado, 'ocupada')))
						.limit(1);
					resultados.unshift({
						plot: par ? { x: par.x, y: par.y } : null,
						ocupante: u.username,
						n_coincidencias: 0,
						top_postas: []
					});
					}
				} else {
					const [g] = await orm()
						.select({ id: grupos.id, slug: grupos.slug })
						.from(grupos)
						.where(sql`lower(${grupos.slug}) = lower(${texto}) AND ${grupos.deleted} = false`)
						.limit(1);
					if (g) {
						const [par] = await orm()
							.select({ x: parcelas.x, y: parcelas.y })
							.from(parcelas)
							.where(and(eq(parcelas.ocupanteId, g.id), eq(parcelas.estado, 'ocupada')))
							.limit(1);
						resultados.unshift({
							plot: par ? { x: par.x, y: par.y } : null,
							ocupante: g.slug,
							n_coincidencias: 0,
							top_postas: []
						});
					}
				}
			}
		}
		const nPostas = lista.length;
		paginado(c, total, limit, offset);
		return c.json({ resultados, n_postas: nPostas, n_cajas: resultados.length }, 200);
	}
});
