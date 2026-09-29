// TYPE: Functional
// ROLE: Cartelera activa (paginado limit/offset).
// RESPONSIBILITY: Listar postas vigentes con total, sin nada de HTTP.
// MAIN OPERATION: listarPostas — cartelera con limit (default 100, máx 200) y offset.

import { listarActivas, postaJson } from './store.ts';
import { enriquecerSocial } from './adhesiones.ts';

// Cartelera activa con paginado (limit/offset ya acotados por paginacion()).
export async function listarPostas(
	limit: number,
	offset: number,
	userId: string | null = null
): Promise<{ filas: Record<string, unknown>[]; total: string }> {
	const { filas, total } = await listarActivas(limit, offset);
	const social = await enriquecerSocial(filas, userId);
	return { filas: filas.map((r) => ({ ...postaJson(r), ...(social[r.id] ?? {}) })), total };
}
