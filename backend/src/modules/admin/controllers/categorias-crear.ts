// TYPE: Functional
// ROLE: Endpoint POST /admin/categorias (alta de categoría, solo admin).
// RESPONSIBILITY: Validar el cuerpo y crear la categoría en 201.
// MAIN OPERATION: crearCategoriaHandler crea (la ruta la pone routes.ts).

import { crearCategoria } from '../services/categorias.ts';
import { NuevaCategoriaInput } from '../contracts/categorias.ts';
import { usuarioDe, ipDe } from '../../auth/guard.ts';
import { auditar } from '../services/auditoria.ts';
import { handler } from '../../../api/validation.ts';

export const crearCategoriaHandler = handler({
		body: NuevaCategoriaInput,
		handler: async (c, { body }) => {
			const admin = usuarioDe(c);
			const fila = await crearCategoria(body as never);
			await auditar(admin.userId, 'categoria_creada', { tipo: 'categoria', id: (fila as { slug: string }).slug }, null, ipDe(c));
			return c.json(fila, 201);
		}
	});
