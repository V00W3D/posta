// TYPE: Functional
// ROLE: Endpoint POST /borradores (abre borrador con el primer texto).
// RESPONSIBILITY: Abrir borrador (201 + Location) con sesión exigida.
// MAIN OPERATION: crearHandler abre el borrador (la ruta la pone routes.ts).

import { usuarioDe } from '../../auth/guard.ts';
import { BorradorTurnoInput } from '../contracts/borradores.ts';
import { abrirBorrador } from '../services/borradores.ts';
import { crearHandler as definirHandler } from '../../../utils/handlers.ts';

// Abre un borrador con el primer texto; 201 + Location.
export const crearHandler = definirHandler({
	body: BorradorTurnoInput,
	handler: async (c, { body }) => {
		const me = usuarioDe(c);
		const { id, cuerpo } = await abrirBorrador(me.userId, body.texto);
		c.header('Location', `/borradores/${id}`);
		return c.json(cuerpo, 201);
	},
});
