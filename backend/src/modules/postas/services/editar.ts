// TYPE: Functional
// ROLE: Edición propia (autoría en el mismo UPDATE).
// RESPONSIBILITY: Editar la posta propia con validación de categoría y estilo, sin HTTP.
// MAIN OPERATION: editarPosta — edita; falla si (400 nada/lat-suelto/categoría, 404 ajena).

import { and, eq } from 'drizzle-orm';
import { sql } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { HTTPException } from 'hono/http-exception';
import { normalizarEstilo } from './estilo.ts';
import { categorias, postas } from '../../../schema.ts';
import { coerceBool, postaDetallePorId, postaJson } from './store.ts';

// Texto libre 1–120; null/vacío lo borra.
function texto120(nombre: string, v: unknown): string | null {
	if (v === undefined || v === null) return null;
	const t = String(v).trim();
	if (!t) return null;
	if (t.length > 120)
		throw new HTTPException(400, { message: 'Datos inválidos: ' + `${nombre} mide 1 a 120 caracteres` });
	return t;
}

// Edita la posta propia (autoría en el mismo UPDATE: ajena es 404).
export async function editarPosta(
	userId: string,
	id: string,
	raw: {
		categoria?: string;
		titulo?: string;
		cuerpo?: string;
		tag?: string | null;
		foto?: string | null;
		zone?: string | null;
		lat?: number | null;
		lng?: number | null;
		precio?: string | null;
		lugar?: string | null;
		flex_price?: unknown;
		disponible?: unknown;
		estilo?: unknown;
	}
): Promise<Record<string, unknown>> {
	const keys = [
		'categoria',
		'titulo',
		'cuerpo',
		'tag',
		'foto',
		'zone',
		'lat',
		'lng',
		'precio',
		'lugar',
		'flex_price',
		'disponible',
		'estilo'
	] as const;
	if (keys.every((k) => raw[k] === undefined))
		throw new HTTPException(400, { message: 'Datos inválidos: ' + 'nada para editar' });
	if ((raw.lat != null) !== (raw.lng != null))
		throw new HTTPException(400, {
			message: 'Datos inválidos: ' + 'lat y lng van juntos o no van'
		});
	let categoriaId: string | null = null;
	if (raw.categoria !== undefined) {
		const filas = await orm()
			.select({ id: categorias.id })
			.from(categorias)
			.where(and(eq(categorias.slug, raw.categoria.trim()), eq(categorias.active, true)))
			.limit(1);
		if (!filas[0])
			throw new HTTPException(400, { message: 'Datos inválidos: ' + 'categoría desconocida' });
		categoriaId = filas[0].id;
	}
	const estiloTxt = raw.estilo === undefined ? null : JSON.stringify(normalizarEstilo(raw.estilo));
	// GRUP-03: autor o quien puede publicar por el grupo (el guard ya lo exigió; acá se revalida).
	const { puedeEditarPosta } = await import('./autoria.ts');
	if (!(await puedeEditarPosta(userId, id)))
		throw new HTTPException(404, { message: 'No encontrado' });
	// Solo las claves enviadas entran al SET (COALESCE de a una, misma semántica cruda).
	const cambios: Record<string, unknown> = {};
	if (categoriaId !== null) cambios['categoriaId'] = categoriaId;
	if (raw.titulo !== undefined) cambios['titulo'] = raw.titulo.trim();
	if (raw.cuerpo !== undefined) cambios['cuerpo'] = raw.cuerpo.trim();
	if (raw.tag !== undefined) cambios['tag'] = raw.tag?.trim() || null;
	if (raw.foto !== undefined) cambios['foto'] = raw.foto?.trim() || null;
	if (raw.zone !== undefined) cambios['zone'] = raw.zone?.trim() || null;
	if (raw.lat !== undefined) cambios['lat'] = raw.lat;
	if (raw.lng !== undefined) cambios['lng'] = raw.lng;
	if (raw.precio !== undefined) cambios['precio'] = texto120('precio', raw.precio);
	if (raw.lugar !== undefined) cambios['lugar'] = texto120('lugar', raw.lugar);
	if (raw.flex_price !== undefined) cambios['flexPrice'] = coerceBool('flex_price', raw.flex_price);
	if (raw.disponible !== undefined) cambios['disponible'] = coerceBool('disponible', raw.disponible);
	if (estiloTxt !== null) cambios['estilo'] = sql`(${estiloTxt}::TEXT)::JSONB`;
	const devueltas = await orm()
		.update(postas)
		.set(cambios as never)
		.where(and(eq(postas.id, id), eq(postas.deleted, false)))
		.returning({ id: postas.id });
	if (devueltas.length === 0) throw new HTTPException(404, { message: 'No encontrado' });
	console.info(JSON.stringify({ evento: 'posta editada', ...{ postaId: id } }));
	const r = await postaDetallePorId(id);
	if (!r) throw new HTTPException(404, { message: 'No encontrado' });
	return postaJson(r);
}
