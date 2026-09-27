// TYPE: Functional
// ROLE: Endpoint POST /borradores/:id/turno (suma un turno).
// RESPONSIBILITY: Sumar turno devolviendo la previa actualizada en 200.
// MAIN OPERATION: turnoHandler suma el turno (la ruta la pone routes.ts).

import { usuarioDe } from '../../auth/guard.ts';
import { BorradorTurnoInput } from '../contracts/borradores.ts';
import { sumarTurno } from '../services/borradores.ts';
import { crearHandler } from '../../../utils/handlers.ts';

// Suma un turno; 200 con previa actualizada.
export const turnoHandler = crearHandler({
	body: BorradorTurnoInput,
	handler: async (c, { body }) => {
		const me = usuarioDe(c);
		return c.json(await sumarTurno(me.userId, c.req.param('id') as string, body.texto), 200);
	},
});
