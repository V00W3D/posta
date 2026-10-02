// TYPE: Functional
// ROLE: Endpoint GET /feed (todas las postas con flag resolved y paginado).
// RESPONSIBILITY: Listar el feed global con filtros, orden y extras por lote.
// MAIN OPERATION: feedHandler delega en buscarPostas y pagina con paginacion().

import * as v from 'valibot';
import { buscarPostas } from '../postas/services/buscar.ts';
import { usuarioOpcional } from '../auth/guard.ts';
import { handler, EntradasPaginacion, paginacion, paginado } from '../../api/validation.ts';
import { BUSQUEDA_LIMITS } from 'posta-shared';

// Query del feed: paginado común más filtros de buscarPostas y orden
// nuevas|vencen-pronto. MAPA-03 NO existe: el mapa sigue con claves/valores;
// esta firma ya acepta texto/atributo para cuando abra GET /mapa/buscar.
const FeedQuery = v.object({
	...EntradasPaginacion,
	q: v.optional(v.string()),
	zona: v.optional(v.string()),
	categoria: v.optional(v.string()),
	categorias: v.optional(v.string()),
	autor: v.optional(v.string()),
	grupo: v.optional(v.string()),
	desde: v.optional(v.string()),
	hasta: v.optional(v.string()),
	atributo_clave: v.optional(v.string()),
	atributo_valor: v.optional(v.string()),
	orden: v.optional(v.picklist(['nuevas', 'vencen-pronto', 'vencen_pronto'])),
	origen: v.optional(v.picklist(['siguiendo']))
});

// Feed global con paginado en headers; cada item suma
// n_mensajes, ultimos_mensajes, n_guardados, mis_adhesiones y guardada.
export const feedHandler = handler({
	query: FeedQuery,
	handler: async (c, { query }) => {
		const { limit, offset } = paginacion(query, 'feed');
		const slugs = `${query.categoria ?? ''},${query.categorias ?? ''}`
			.split(',')
			.map((s) => s.trim())
			.filter((s) => s.length > 0 && s.length <= BUSQUEDA_LIMITS.slugCategoria.max);
		const me = await usuarioOpcional(c);
		const { filas, total } = await buscarPostas(
			{
				texto: query.q?.trim() || null,
				categorias: slugs,
				zona: query.zona?.trim() || null,
				autor: query.autor?.trim() || null,
				grupo: query.grupo?.trim() || null,
				desde: query.desde?.trim() || null,
				hasta: query.hasta?.trim() || null,
				atributoClave: query.atributo_clave?.trim() || null,
				atributoValor: query.atributo_valor?.trim() || null,
				orden: query.orden === 'vencen_pronto' ? 'vencen-pronto' : (query.orden ?? 'nuevas'),
				origen: query.origen ?? null
			},
			me?.userId ?? null,
			limit,
			offset
		);
		paginado(c, total, limit, offset);
		return c.json(filas, 200);
	}
});
