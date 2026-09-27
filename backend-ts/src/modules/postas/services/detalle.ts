// TYPE: Functional
// ROLE: Detalle público espejo de services/detalle.rs (vigente aunque resuelta).
// RESPONSIBILITY: Traer la posta con sus items, sin nada de HTTP.
// MAIN OPERATION: verPosta — detalle; falla si (404 formato ajeno o inexistente).

import { query, queryOpt } from '../../../db.ts';
import { HTTPException } from 'hono/http-exception';
import { POSTA_DETALLE, type PostaRow, postaJson, esUuid } from './store.ts';

// Detalle público (vigente aunque resuelta); 404 sin oráculo.
export async function verPosta(id: string): Promise<Record<string, unknown>> {
	if (!esUuid(id)) throw new HTTPException(404, { message: 'No encontrado' });
	const r = await queryOpt<PostaRow>(
		`${POSTA_DETALLE}
     WHERE p.id = $1 AND p.deleted = FALSE AND (p.expires_at IS NULL OR p.expires_at > now())`,
		[id]
	);
	if (!r) throw new HTTPException(404, { message: 'No encontrado' });
	const items = await query(
		`SELECT kind, label, data::TEXT AS data, position FROM posta_items WHERE posta_id = $1 ORDER BY position`,
		[id]
	);
	return postaJson(
		r,
		items.map((it) => ({ ...it, data: JSON.parse((it as { data: string }).data) }))
	);
}
