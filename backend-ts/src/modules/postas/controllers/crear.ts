// TYPE: Functional
// ROLE: Endpoint POST /postas (publica con autor = token e idempotencia).
// RESPONSIBILITY: Publicar con Idempotency-Key uuid v4 opcional que reusa el 201.
// MAIN OPERATION: crearHandler publica la posta (la ruta la pone routes.ts).

import { usuarioDe } from '../../auth/guard.ts';
import { CrearPostaInput } from '../contracts/crear.ts';
import { claveIdempotente, idemBuscar, idemGuardar } from '../services/idempotencia.ts';
import { publicarPosta } from '../services/crear.ts';
import { crearHandler as definirHandler } from '../../../utils/handlers.ts';

// Publica una posta (autor = token). Idempotency-Key uuid v4 opcional reusa el 201.
export const crearHandler = definirHandler({
	body: CrearPostaInput,
	handler: async (c, { body }) => {
		const me = usuarioDe(c);
		const key = claveIdempotente(c.req.header('Idempotency-Key'));
		if (key) {
			const previa = idemBuscar(me.userId, key);
			if (previa) {
				c.header('Location', previa.location);
				c.header('Content-Type', 'application/json');
				return c.body(previa.cuerpo, 201);
			}
		}
		const { out, cuerpo, location } = await publicarPosta(
			me.userId,
			body as Parameters<typeof publicarPosta>[1]
		);
		if (key) idemGuardar(me.userId, key, cuerpo, location);
		c.header('Location', location);
		return c.json(out, 201);
	},
});
