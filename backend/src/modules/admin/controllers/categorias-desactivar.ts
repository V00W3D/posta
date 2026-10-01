// TYPE: Functional
// ROLE: Endpoint PATCH /admin/categorias/:slug/desactivar (solo admin).
// RESPONSIBILITY: Desactivar la categoría en 200 sin borrar sus postas.
// MAIN OPERATION: desactivarCategoriaHandler desactiva (la ruta la pone routes.ts).

import * as v from 'valibot';
import { desactivarCategoria } from '../services/categorias.ts';
import { usuarioDe, ipDe } from '../../auth/guard.ts';
import { auditar } from '../services/auditoria.ts';
import { handler } from '../../../utils/handlers.ts';

const SlugParam = v.object({ slug: v.pipe(v.string(), v.minLength(1)) });

export const desactivarCategoriaHandler = handler({
	params: SlugParam,
		handler: async (c, { params }) => {
			const admin = usuarioDe(c);
			const fila = await desactivarCategoria(params.slug);
			await auditar(admin.userId, 'categoria_desactivada', { tipo: 'categoria', id: (fila as { slug: string }).slug }, null, ipDe(c));
			return c.json(fila, 200);
		}
	});
