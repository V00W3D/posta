// TYPE: Functional
// ROLE: Cartelera activa (paginado limit/offset).
// RESPONSIBILITY: Listar postas vigentes con total, sin nada de HTTP.
// MAIN OPERATION: listarPostas — cartelera con limit (default 100, máx 200) y offset.

import { listarActivas, postaJson } from './store.ts';
import { enriquecerSocial } from './adhesiones.ts';

// Cartelera activa con paginado (limit default 100 máx 200, offset default 0).
export async function listarPostas(
	limitRaw: string | undefined,
	offsetRaw: string | undefined,
	userId: string | null = null
): Promise<{ filas: Record<string, unknown>[]; total: string }> {
	const limit = Math.min(200, Math.max(1, Number(limitRaw ?? 100) || 100));
	const offset = Math.max(0, Number(offsetRaw ?? 0) || 0);
	const { filas, total } = await listarActivas(limit, offset);
	const social = await enriquecerSocial(filas, userId);
	return { filas: filas.map((r) => ({ ...postaJson(r), ...(social[r.id] ?? {}) })), total };
}
