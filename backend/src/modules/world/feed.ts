// TYPE: Functional
// ROLE: Endpoint GET /feed (todas las postas con flag resolved y paginado).
// RESPONSIBILITY: Listar el feed global con limit/offset/zona/categoria y extras por lote.
// MAIN OPERATION: feedHandler devuelve el feed con n_mensajes, ultimos_mensajes y n_guardados (la ruta la pone world/routes.ts).

import * as v from 'valibot';
import { extrasDelFeed, listarFeed } from '../postas/services/store.ts';
import { enriquecerSocial } from '../postas/services/adhesiones.ts';
import { usuarioOpcional } from '../auth/guard.ts';
import { postaJson } from '../postas/services/store.ts';
import { handler, EntradasPaginacion, paginacion, paginado } from '../../utils/handlers.ts';

// Query del feed: paginado común (topes de PAGINACION_LIMITS.feed) más
// filtro ?zona= exacto y ?categoria= (slugs coma-separados, strings).
const FeedQuery = v.object({
	...EntradasPaginacion,
	zona: v.optional(v.string()),
	categoria: v.optional(v.string())
});

// Feed global con paginado en headers (limit/offset acotados por paginacion()),
// filtro ?zona= exacto y ?categoria= (slugs coma-separados); cada item suma
// n_mensajes, ultimos_mensajes (máx 2) y n_guardados.
export const feedHandler = handler({
	query: FeedQuery,
	handler: async (c, { query }) => {
		const { limit, offset } = paginacion(query, 'feed');
		const zona = query.zona?.trim() || null;
		const slugs = (query.categoria ?? '')
			.split(',')
			.map((s) => s.trim())
			.filter((s) => s.length > 0 && s.length <= 30);
		const me = await usuarioOpcional(c);
		const { filas, total } = await listarFeed(limit, offset, zona, slugs);
		const extras = await extrasDelFeed(filas.map((r) => r.id));
		const social = await enriquecerSocial(filas, me?.userId ?? null);
		paginado(c, total, limit, offset);
		return c.json(filas.map((r) => ({ ...postaJson(r), ...(extras[r.id] ?? {}), ...(social[r.id] ?? {}) })), 200);
	}
});
