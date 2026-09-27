// TYPE: Functional
// ROLE: Esquema de categoría espejo de services/plantilla.rs (404 si no existe).
// RESPONSIBILITY: Traer la plantilla con su esquema parseado, sin nada de HTTP.
// MAIN OPERATION: verPlantilla — esquema; falla si (404 slug desconocido).

import { queryOpt } from "../../../utils/db.ts";
import { AppError } from "../../../utils/error.ts";

export async function verPlantilla(slug: string): Promise<{ categoria: string; esquema: unknown }> {
  const r = await queryOpt<{ categoria: string; esquema: string }>(
    `SELECT c.slug AS categoria, pl.esquema::TEXT AS esquema FROM plantillas pl JOIN categorias c ON c.id = pl.categoria_id WHERE c.slug = $1`, [slug],
  );
  if (!r) throw AppError.notFound();
  return { categoria: r.categoria, esquema: JSON.parse(r.esquema) };
}
