// TYPE: Functional
// ROLE: Endpoint GET /categorias (catálogo público).
// RESPONSIBILITY: Listar las categorías activas con drizzle directo.
// MAIN OPERATION: endpoint(ContratoListarCategorias, ...) selecciona y devuelve.

import { asc, eq } from 'drizzle-orm';
import type { Hono } from 'hono';
import { ContratoListarCategorias } from 'posta-shared';
import { orm } from '../config/pgsql.ts';
import { categorias } from '../schema.ts';
import { endpoint } from '../endpoint.ts';

// Propósito: exponer el catálogo público. Sin sesión ni límite.
export function montarCategorias(app: Hono): void {
	endpoint(app, ContratoListarCategorias, async () => {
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
	});
}
