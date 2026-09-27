// TYPE: Functional
// ROLE: Edición propia espejo de services/editar.rs (autoría en el mismo UPDATE).
// RESPONSIBILITY: Editar la posta propia con validación de categoría y estilo, sin HTTP.
// MAIN OPERATION: editarPosta — edita; falla si (400 nada/lat-suelto/categoría, 404 ajena).

import { queryOpt, execute, log } from '../../../db.ts';
import { HTTPException } from 'hono/http-exception';
import { normalizarEstilo } from './estilo.ts';
import { POSTA_DETALLE, type PostaRow, postaJson, esUuid } from './store.ts';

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
		estilo?: unknown;
	}
): Promise<Record<string, unknown>> {
	if (!esUuid(id)) throw new HTTPException(404, { message: 'No encontrado' });
	const keys = [
		'categoria',
		'titulo',
		'cuerpo',
		'tag',
		'foto',
		'zone',
		'lat',
		'lng',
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
		const cat = await queryOpt<{ id: string }>(
			`SELECT id FROM categorias WHERE slug = $1 AND active = TRUE`,
			[raw.categoria.trim()]
		);
		if (!cat)
			throw new HTTPException(400, { message: 'Datos inválidos: ' + 'categoría desconocida' });
		categoriaId = cat.id;
	}
	const estiloTxt = raw.estilo === undefined ? null : JSON.stringify(normalizarEstilo(raw.estilo));
	const tocadas = await execute(
		`UPDATE postas SET categoria_id = COALESCE($3, categoria_id), titulo = COALESCE($4, titulo), cuerpo = COALESCE($5, cuerpo), tag = COALESCE($6, tag), foto = COALESCE($7, foto), zone = COALESCE($8, zone), lat = COALESCE($9, lat), lng = COALESCE($10, lng), estilo = COALESCE(($11::TEXT)::JSONB, estilo) WHERE id = $1 AND author_id = $2 AND deleted = FALSE`,
		[
			id,
			userId,
			categoriaId,
			raw.titulo?.trim() ?? null,
			raw.cuerpo?.trim() ?? null,
			raw.tag?.trim() || null,
			raw.foto?.trim() || null,
			raw.zone?.trim() || null,
			raw.lat ?? null,
			raw.lng ?? null,
			estiloTxt
		]
	);
	if (tocadas === 0) throw new HTTPException(404, { message: 'No encontrado' });
	log('info', 'posta editada', { postaId: id });
	const r = await queryOpt<PostaRow>(`${POSTA_DETALLE} WHERE p.id = $1 AND p.deleted = FALSE`, [
		id
	]);
	if (!r) throw new HTTPException(404, { message: 'No encontrado' });
	return postaJson(r);
}
