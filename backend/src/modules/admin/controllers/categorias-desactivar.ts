// TYPE: Functional
// ROLE: Endpoint PATCH /admin/categorias/:slug/desactivar (solo admin).
// RESPONSIBILITY: Desactivar la categoría en 200 sin borrar sus postas.
// MAIN OPERATION: desactivarCategoriaHandler desactiva (la ruta la pone routes.ts).

import { desactivarCategoria } from '../services/categorias.ts';
import { usuarioDe, ipDe } from '../../auth/guard.ts';
import { auditar } from '../services/auditoria.ts';
import { handler } from '../../../utils/handlers.ts';

export const desactivarCategoriaHandler = handler({
		handler: async (c) => {
			const admin = usuarioDe(c);
			const fila = await desactivarCategoria(c.req.param('slug') as string);
			await auditar(admin.userId, 'categoria_desactivada', { tipo: 'categoria', id: (fila as { slug: string }).slug }, null, ipDe(c));
			return c.json(fila, 200);
		}
	});
