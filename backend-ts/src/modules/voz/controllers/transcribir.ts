// TYPE: Functional
// ROLE: Endpoint de voz espejo del Rust: transcribe WAV crudo (mismo 413/400/503).
// RESPONSIBILITY: Exigir sesión, pasar el cuerpo al servicio y devolver su resultado.
// MAIN OPERATION: transcribirHandler transcribe (la ruta la pone routes.ts).

import { transcribir } from '../services/voz.ts';
import { crearHandler } from '../../../utils/handlers.ts';

// Sesión exigida (la inferencia consume CPU). Topes y 503 los decide el servicio.
export const transcribirHandler = crearHandler({
	handler: async (c) => {
		const buf = await c.req.arrayBuffer();
		const out = transcribir(c.req.header('content-type') ?? '', buf);
		return c.json(out, 200);
	},
});
