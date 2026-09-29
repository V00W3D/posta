// TYPE: Functional
// ROLE: Esquema de categoría (404 si no existe).
// RESPONSIBILITY: Traer la plantilla con su esquema parseado, sin nada de HTTP.
// MAIN OPERATION: verPlantilla — esquema; falla si (404 slug desconocido).

import { and, eq, sql } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { HTTPException } from 'hono/http-exception';
import { categorias, plantillas } from '../../../schema.ts';

export async function verPlantilla(slug: string): Promise<{ categoria: string; esquema: unknown }> {
	const filas = await orm()
		.select({
			categoria: categorias.slug,
			esquema: sql<string>`${plantillas.esquema}::TEXT`.as('esquema')
		})
		.from(plantillas)
		.innerJoin(categorias, eq(categorias.id, plantillas.categoriaId))
		.where(and(eq(categorias.slug, slug), eq(categorias.active, true)))
		.limit(1);
	const r = filas[0];
	if (!r) throw new HTTPException(404, { message: 'No encontrado' });
	return { categoria: r.categoria, esquema: JSON.parse(r.esquema) };
}
