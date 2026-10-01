// TYPE: Functional
// ROLE: Alta y desactivación de categorías por admin (POST-05, extiende ADM-01).
// RESPONSIBILITY: Crear categorías y desactivarlas sin borrar postas, sin nada de HTTP.
// MAIN OPERATION: crearCategoria y desactivarCategoria — 409 slug repetido, 404 slug ajeno.

import { eq } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { HTTPException } from 'hono/http-exception';
import { categorias } from '../../../schema.ts';
import { CATEGORIA_LIMITS } from 'posta-shared';

export interface NuevaCategoria {
	slug: string;
	label_es: string;
	label_en?: string;
	accent_hex?: string;
	icon?: string;
}

// Da de alta una categoría activa; slug único (minúsculas, sin espacios).
// Propósito: el admin agrega sin tocar catálogos por SQL ni migraciones.
export async function crearCategoria(raw: NuevaCategoria): Promise<Record<string, unknown>> {
	const slug = raw.slug.trim().toLowerCase();
	if (!new RegExp(`^[a-z0-9_]{${CATEGORIA_LIMITS.slug.min},${CATEGORIA_LIMITS.slug.max}}$`).test(slug))
		throw new HTTPException(400, { message: 'Datos inválidos: slug vale [a-z0-9_] de 2 a 40' });
	const labelEs = raw.label_es.trim();
	if (labelEs.length < CATEGORIA_LIMITS.label.min || labelEs.length > CATEGORIA_LIMITS.label.max)
		throw new HTTPException(400, { message: 'Datos inválidos: label_es mide 2 a 60 caracteres' });
	try {
		const filas = await orm()
			.insert(categorias)
			.values({
				slug,
				labelEs,
				labelEn: raw.label_en?.trim() || labelEs,
				accentHex: raw.accent_hex?.trim() || '#888888',
				icon: raw.icon?.trim() || 'tag'
			} as never)
			.returning({ slug: categorias.slug, label_es: categorias.labelEs, active: categorias.active });
		return filas[0] as Record<string, unknown>;
	} catch {
		throw new HTTPException(409, { message: 'la categoría ya existe' });
	}
}

// Desactiva sin borrar: deja de ofrecerse en el alta pero sus postas siguen visibles.
// Propósito: una categoría con postas no se elimina (POST-05).
export async function desactivarCategoria(slug: string): Promise<Record<string, unknown>> {
	const filas = await orm()
		.update(categorias)
		.set({ active: false })
		.where(eq(categorias.slug, slug.trim().toLowerCase()))
		.returning({ slug: categorias.slug, active: categorias.active });
	if (!filas[0]) throw new HTTPException(404, { message: 'No encontrado' });
	return filas[0] as Record<string, unknown>;
}
