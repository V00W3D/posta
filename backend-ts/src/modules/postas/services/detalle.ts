// TYPE: Functional
// ROLE: Detalle público espejo de services/detalle.rs (vigente aunque resuelta).
// RESPONSIBILITY: Traer la posta con sus items, sin nada de HTTP.
// MAIN OPERATION: verPosta — detalle; falla si (404 formato ajeno o inexistente).

import { HTTPException } from 'hono/http-exception';
import { itemsDe, postaDetallePorId, postaJson, esUuid } from './store.ts';

// Detalle público (vigente aunque resuelta); 404 sin oráculo.
export async function verPosta(id: string): Promise<Record<string, unknown>> {
	if (!esUuid(id)) throw new HTTPException(404, { message: 'No encontrado' });
	const r = await postaDetallePorId(id);
	if (!r) throw new HTTPException(404, { message: 'No encontrado' });
	return postaJson(r, await itemsDe(id));
}
