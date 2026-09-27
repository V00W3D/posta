// TYPE: Functional
// ROLE: Cartelera activa espejo de services/listar.rs (paginado limit/offset).
// RESPONSIBILITY: Listar postas vigentes con total, sin nada de HTTP.
// MAIN OPERATION: listarPostas — cartelera con limit (default 100, máx 200) y offset.

import { query, queryOne } from "../../../utils/db.ts";
import { COLUMNAS, type PostaRow, postaJson } from "./store.ts";

// Cartelera activa con paginado (limit default 100 máx 200, offset default 0).
export async function listarPostas(limitRaw: string | undefined, offsetRaw: string | undefined): Promise<{ filas: Record<string, unknown>[]; total: string }> {
  const limit = Math.min(200, Math.max(1, Number(limitRaw ?? 100) || 100));
  const offset = Math.max(0, Number(offsetRaw ?? 0) || 0);
  const filas = await query<PostaRow>(
    `SELECT ${COLUMNAS} FROM v_postas_activas ORDER BY created_at DESC LIMIT $1 OFFSET $2`, [limit, offset],
  );
  const total = (await queryOne<{ total: string }>(`SELECT COUNT(*) AS total FROM v_postas_activas`, [])).total;
  return { filas: filas.map((r) => postaJson(r)), total };
}
