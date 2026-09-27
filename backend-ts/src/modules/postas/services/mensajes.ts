// TYPE: Functional
// ROLE: Chat y encuentro espejo de services/mensajes.rs (el encuentro vive acá como en el Rust).
// RESPONSIBILITY: Listar/publicar mensajes con detecciones y fijar encuentros, sin HTTP.
// MAIN OPERATION: listar/crearMensaje y fijarEncuentro (solo participantes); falla si (404, 400 cuerpo).

import { query, queryOpt, queryOne, execute } from '../../../db.ts';
import { HTTPException } from 'hono/http-exception';
import { leerMensaje } from './lector.ts';
import { esUuid } from './store.ts';

// Chat: lista los mensajes de la posta visible.
export async function listarMensajes(id: string): Promise<Record<string, unknown>[]> {
	if (!esUuid(id)) throw new HTTPException(404, { message: 'No encontrado' });
	const vis = await queryOpt<{ id: string }>(
		`SELECT id FROM postas WHERE id = $1 AND deleted = FALSE AND (expires_at IS NULL OR expires_at > now())`,
		[id]
	);
	if (!vis) throw new HTTPException(404, { message: 'No encontrado' });
	return query(
		`SELECT id, author_id, cuerpo, created_at FROM posta_mensajes WHERE posta_id = $1 ORDER BY created_at ASC, id ASC`,
		[id]
	);
}

// Chat: publica un mensaje con detecciones del lector.
export async function crearMensaje(
	userId: string,
	id: string,
	cuerpoRaw: string
): Promise<{ mensaje: Record<string, unknown>; detecciones: ReturnType<typeof leerMensaje> }> {
	if (!esUuid(id)) throw new HTTPException(404, { message: 'No encontrado' });
	const vis = await queryOpt<{ id: string }>(
		`SELECT id FROM postas WHERE id = $1 AND deleted = FALSE AND (expires_at IS NULL OR expires_at > now())`,
		[id]
	);
	if (!vis) throw new HTTPException(404, { message: 'No encontrado' });
	const cuerpo = cuerpoRaw.trim();
	if (!cuerpo || [...cuerpo].length > 1000)
		throw new HTTPException(400, {
			message: 'Datos inválidos: ' + 'el cuerpo mide 1 a 1000 caracteres'
		});
	const msg = await queryOne(
		`INSERT INTO posta_mensajes (posta_id, author_id, cuerpo) VALUES ($1,$2,$3) RETURNING id, author_id, cuerpo, created_at`,
		[id, userId, cuerpo]
	);
	return { mensaje: msg, detecciones: leerMensaje(cuerpo) };
}

// Fija el encuentro (solo participantes): items date+attribute y constancia en el chat.
export async function fijarEncuentro(
	userId: string,
	id: string,
	lugarRaw: string,
	cuandoRaw: string
): Promise<Record<string, unknown>> {
	if (!esUuid(id)) throw new HTTPException(404, { message: 'No encontrado' });
	const lugar = lugarRaw.trim();
	const cuando = cuandoRaw.trim();
	if (!lugar || [...lugar].length > 200 || !cuando || [...cuando].length > 200) {
		throw new HTTPException(400, {
			message: 'Datos inválidos: ' + 'lugar y cuándo miden 1 a 200 caracteres'
		});
	}
	const autor = await queryOpt<{ author_id: string }>(
		`SELECT author_id FROM postas WHERE id = $1 AND deleted = FALSE`,
		[id]
	);
	if (!autor) throw new HTTPException(404, { message: 'No encontrado' });
	const participo =
		autor.author_id === userId ||
		(await queryOpt<{ id: string }>(
			`SELECT id FROM posta_mensajes WHERE posta_id = $1 AND author_id = $2 LIMIT 1`,
			[id, userId]
		)) !== null;
	if (!participo) throw new HTTPException(404, { message: 'No encontrado' });
	const max = await queryOne<{ m: string }>(
		`SELECT COALESCE(MAX(position), 0) AS m FROM posta_items WHERE posta_id = $1`,
		[id]
	);
	const pos = Number(max.m) + 1;
	await execute(
		`INSERT INTO posta_items (posta_id, kind, label, data, position) VALUES ($1,'date','encuentro',($2::TEXT)::JSONB,$3), ($1,'attribute','lugar',($4::TEXT)::JSONB,$5)`,
		[
			id,
			JSON.stringify({ start: cuando }),
			pos,
			JSON.stringify({ key: 'lugar_encuentro', value: lugar }),
			pos + 1
		]
	);
	return queryOne(
		`INSERT INTO posta_mensajes (posta_id, author_id, cuerpo) VALUES ($1,$2,$3) RETURNING id, author_id, cuerpo, created_at`,
		[id, userId, `encuentro fijado: ${lugar} — ${cuando}`]
	);
}
