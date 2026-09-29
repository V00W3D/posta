// TYPE: Functional
// ROLE: Endpoint GET /feed (todas las postas con flag resolved y paginado).
// RESPONSIBILITY: Listar el feed global con limit/offset/zona/categoria y extras por lote.
// MAIN OPERATION: feedHandler devuelve el feed con n_mensajes, ultimos_mensajes y n_guardados (la ruta la pone world/routes.ts).

import { extrasDelFeed, listarFeed } from '../postas/services/store.ts';
import { enriquecerSocial } from '../postas/services/adhesiones.ts';
import { usuarioOpcional } from '../auth/guard.ts';
import { postaJson } from '../postas/services/store.ts';
import { handler } from '../../utils/handlers.ts';
import { normalizarPaginacion } from 'posta-shared';

// Feed global con paginado en headers (topes de PAGINACION_LIMITS.feed),
// filtro ?zona= exacto y ?categoria= (slugs coma-separados); cada item suma
// n_mensajes, ultimos_mensajes (máx 2) y n_guardados.
export const feedHandler = handler({
	handler: async (c) => {
		const { limit, offset } = normalizarPaginacion(c.req.query('limit'), c.req.query('offset'), 'feed');
		const zona = c.req.query('zona')?.trim() || null;
		const slugs = (c.req.query('categoria') ?? '')
			.split(',')
			.map((s) => s.trim())
			.filter((s) => s.length > 0 && s.length <= 30);
		const me = await usuarioOpcional(c);
		const { filas, total } = await listarFeed(limit, offset, zona, slugs);
		const extras = await extrasDelFeed(filas.map((r) => r.id));
		const social = await enriquecerSocial(filas, me?.userId ?? null);
		c.header('X-Total-Count', String(total));
		return c.json(filas.map((r) => ({ ...postaJson(r), ...(extras[r.id] ?? {}), ...(social[r.id] ?? {}) })), 200);
	}
});
