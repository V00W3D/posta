// TYPE: Functional
// ROLE: Endpoint GET /postas/:id (detalle público, 404 sin oráculo).
// RESPONSIBILITY: Devolver el detalle vigente aunque resuelta.
// MAIN OPERATION: verHandler devuelve el detalle (la ruta la pone routes.ts).

import { verPosta } from '../services/detalle.ts';
import { ipDe, usuarioOpcional } from '../../auth/guard.ts';
import { handler, UuidParam } from '../../../utils/handlers.ts';

// Detalle público (vigente aunque resuelta); 404 sin oráculo.
export const verHandler = handler({
	params: UuidParam,
	handler: async (c, { params }) => {
		const me = await usuarioOpcional(c);
		return c.json(await verPosta(params.id, me?.userId ?? null, ipDe(c)), 200);
	},
});
