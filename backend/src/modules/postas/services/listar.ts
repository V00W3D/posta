// TYPE: Functional
// ROLE: Cartelera activa (paginado limit/offset).
// RESPONSIBILITY: Listar postas vigentes con total, sin nada de HTTP.
// MAIN OPERATION: listarPostas delega en buscarPostas (POST-09, sin consulta propia).

import { buscarPostas } from './buscar.ts';

// Cartelera activa con paginado (limit/offset ya acotados por paginacion()).
export async function listarPostas(
	limit: number,
	offset: number,
	userId: string | null = null
): Promise<{ filas: Record<string, unknown>[]; total: string }> {
	return buscarPostas({}, userId, limit, offset);
}
