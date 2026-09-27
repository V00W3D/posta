// TYPE: Functional
// ROLE: Catálogo de categorías espejo de services/categorias.rs (público, ordenado).
// RESPONSIBILITY: Listar categorías activas, sin nada de HTTP.
// MAIN OPERATION: listarCategorias — catálogo público.

import { query } from "../../../utils/db.ts";

// Catálogos públicos.
export async function listarCategorias(): Promise<Record<string, unknown>[]> {
  return query(`SELECT slug, label_es, accent_hex FROM categorias WHERE active = TRUE ORDER BY sort_order, slug`, []);
}
