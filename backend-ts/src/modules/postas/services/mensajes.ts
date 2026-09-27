// TYPE: Functional
// ROLE: Chat y encuentro espejo de services/mensajes.rs (el encuentro vive acá como en el Rust).
// RESPONSIBILITY: Listar/publicar mensajes con detecciones y fijar encuentros, sin HTTP.
// MAIN OPERATION: listar/crearMensaje y fijarEncuentro (solo participantes); falla si (404, 400 cuerpo).

import { and, asc, eq, gt, isNull, or, sql } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { HTTPException } from 'hono/http-exception';
import { leerMensaje } from './lector.ts';
import { postaItems, postaMensajes, postas } from '../../../schema.ts';
import { esUuid } from './store.ts';

function visible() {
	return and(
		eq(postas.deleted, false),
		or(isNull(postas.expiresAt), gt(postas.expiresAt, sql`now()`))
	);
}

async function exigirVisible(id: string): Promise<void> {
	const filas = await orm()
		.select({ id: postas.id })
		.from(postas)
		.where(and(eq(postas.id, id), visible()))
		.limit(1);
	if (!filas[0]) throw new HTTPException(404, { message: 'No encontrado' });
}

// Chat: lista los mensajes de la posta visible.
export async function listarMensajes(id: string): Promise<Record<string, unknown>[]> {
	if (!esUuid(id)) throw new HTTPException(404, { message: 'No encontrado' });
	await exigirVisible(id);
	return orm()
		.select({
			id: postaMensajes.id,
			author_id: postaMensajes.authorId,
			cuerpo: postaMensajes.cuerpo,
			created_at: postaMensajes.createdAt
		})
		.from(postaMensajes)
		.where(eq(postaMensajes.postaId, id))
		.orderBy(asc(postaMensajes.createdAt), asc(postaMensajes.id));
}

// Chat: publica un mensaje con detecciones del lector.
export async function crearMensaje(
	userId: string,
	id: string,
	cuerpoRaw: string
): Promise<{ mensaje: Record<string, unknown>; detecciones: ReturnType<typeof leerMensaje> }> {
	if (!esUuid(id)) throw new HTTPException(404, { message: 'No encontrado' });
	await exigirVisible(id);
	const cuerpo = cuerpoRaw.trim();
	if (!cuerpo || [...cuerpo].length > 1000)
		throw new HTTPException(400, {
			message: 'Datos inválidos: ' + 'el cuerpo mide 1 a 1000 caracteres'
		});
	const ins = await orm()
		.insert(postaMensajes)
		.values({ postaId: id, authorId: userId, cuerpo })
		.returning({
			id: postaMensajes.id,
			author_id: postaMensajes.authorId,
			cuerpo: postaMensajes.cuerpo,
			created_at: postaMensajes.createdAt
		});
	const msg = ins[0];
	if (!msg) throw new HTTPException(500, { message: 'Error interno del servidor' });
	return { mensaje: msg as Record<string, unknown>, detecciones: leerMensaje(cuerpo) };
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
	const autorFilas = await orm()
		.select({ authorId: postas.authorId })
		.from(postas)
		.where(and(eq(postas.id, id), eq(postas.deleted, false)))
		.limit(1);
	const autor = autorFilas[0];
	if (!autor) throw new HTTPException(404, { message: 'No encontrado' });
	const participo =
		autor.authorId === userId ||
		(
			await orm()
				.select({ id: postaMensajes.id })
				.from(postaMensajes)
				.where(and(eq(postaMensajes.postaId, id), eq(postaMensajes.authorId, userId)))
				.limit(1)
		).length > 0;
	if (!participo) throw new HTTPException(404, { message: 'No encontrado' });
	const maxFilas = await orm()
		.select({ m: sql<string>`COALESCE(MAX(${postaItems.position}), 0)`.as('m') })
		.from(postaItems)
		.where(eq(postaItems.postaId, id));
	const pos = Number(maxFilas[0]?.m ?? 0) + 1;
	await orm().insert(postaItems).values([
		{
			postaId: id,
			kind: 'date',
			label: 'encuentro',
			data: sql`(${JSON.stringify({ start: cuando })}::TEXT)::JSONB`,
			position: pos
		},
		{
			postaId: id,
			kind: 'attribute',
			label: 'lugar',
			data: sql`(${JSON.stringify({ key: 'lugar_encuentro', value: lugar })}::TEXT)::JSONB`,
			position: pos + 1
		}
	] as typeof postaItems.$inferInsert[]);
	const ins = await orm()
		.insert(postaMensajes)
		.values({ postaId: id, authorId: userId, cuerpo: `encuentro fijado: ${lugar} — ${cuando}` })
		.returning({
			id: postaMensajes.id,
			author_id: postaMensajes.authorId,
			cuerpo: postaMensajes.cuerpo,
			created_at: postaMensajes.createdAt
		});
	const msg = ins[0];
	if (!msg) throw new HTTPException(500, { message: 'Error interno del servidor' });
	return msg as Record<string, unknown>;
}
