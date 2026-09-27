// TYPE: Functional
// ROLE: Endpoint POST /borradores/:id/publicar (publica, idempotente).
// RESPONSIBILITY: Publicar el borrador (republicar devuelve la misma posta, 201 + Location).
// MAIN OPERATION: publicarHandler publica el borrador (la ruta la pone routes.ts).

import { usuarioDe } from '../../auth/guard.ts';
import { publicarBorrador } from '../services/borradores.ts';
import { crearHandler } from '../../../utils/handlers.ts';

// Publica el borrador completo; idempotente (republicar devuelve la misma posta); 201 + Location.
export const publicarHandler = crearHandler({
	handler: async (c) => {
		const me = usuarioDe(c);
		const { posta, location } = await publicarBorrador(me.userId, c.req.param('id') as string);
		c.header('Location', location);
		return c.json(posta, 201);
	},
});
