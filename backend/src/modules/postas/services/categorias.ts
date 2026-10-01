// TYPE: Functional
// ROLE: Catálogo de categorías (público, ordenado).
// RESPONSIBILITY: Listar categorías activas, sin nada de HTTP.
// MAIN OPERATION: listarCategorias — catálogo público.

import { asc, eq } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { categorias } from '../../../schema.ts';

// Catálogos públicos.
export async function listarCategorias(): Promise<Record<string, unknown>[]> {
	return orm()
		.select({
			slug: categorias.slug,
			label_es: categorias.labelEs,
			accent_hex: categorias.accentHex,
			icon: categorias.icon,
			active: categorias.active
		})
		.from(categorias)
		.where(eq(categorias.active, true))
		.orderBy(asc(categorias.sortOrder), asc(categorias.slug));
}
