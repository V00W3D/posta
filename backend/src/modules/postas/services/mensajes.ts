// TYPE: Functional
// ROLE: Chat y encuentro (chat + encuentro con reglas).
// RESPONSIBILITY: Listar/publicar mensajes con detecciones y fijar encuentros, sin HTTP.
// MAIN OPERATION: listar/crearMensaje y fijarEncuentro (solo participantes); falla si (404, 400 cuerpo).

import { and, asc, eq, gt, isNull, or, sql } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { HTTPException } from 'hono/http-exception';
import { leerMensaje } from './lector.ts';
import { postaItems, postaMensajes, postas } from '../../../schema.ts';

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

async function autorDePosta(id: string): Promise<string | null> {
	const filas = await orm().select({ authorId: postas.authorId }).from(postas).where(eq(postas.id, id)).limit(1);
	return filas[0]?.authorId ?? null;
}

// Chat: lista paginada (más nuevos al final; limit/offset cargan hacia atrás).
// SOC-02: bloqueado → 404. Cabecera política: los mensajes son públicos para
// quien ve la posta; MOD-02/SOC-05 no existen → ocultar ajeno queda TODO.
export async function listarMensajes(
	id: string,
	userId: string | null = null,
	page: { limit?: number; offset?: number } = {}
): Promise<{ mensajes: Record<string, unknown>[]; total: number }> {
	await exigirVisible(id);
	if (userId) {
		const autor = await autorDePosta(id);
		if (autor && autor !== userId) {
			const { bloqueadoEntre } = await import('../../social/vinculos.ts');
			if (await bloqueadoEntre(userId, autor)) throw new HTTPException(404, { message: 'No encontrado' });
		}
	}
	const limit = Math.min(50, Math.max(1, page.limit ?? 50));
	const offset = Math.max(0, page.offset ?? 0);
	const totalFilas = await orm()
		.select({ n: sql<string>`COUNT(*)`.as('n') })
		.from(postaMensajes)
		.where(and(eq(postaMensajes.postaId, id), eq(postaMensajes.deleted, false)));
	const total = Number(totalFilas[0]?.n ?? 0);
	const filas = await orm()
		.select({
			id: postaMensajes.id,
			author_id: postaMensajes.authorId,
			cuerpo: postaMensajes.cuerpo,
			created_at: postaMensajes.createdAt
		})
		.from(postaMensajes)
		.where(and(eq(postaMensajes.postaId, id), eq(postaMensajes.deleted, false)))
		.orderBy(asc(postaMensajes.createdAt), asc(postaMensajes.id))
		.limit(limit)
		.offset(offset);
	return { mensajes: filas as Record<string, unknown>[], total };
}

// Chat: publica un mensaje con detecciones del lector (SOC-02: bloqueado → 403 sin revelar causa).
export async function crearMensaje(
	userId: string,
	id: string,
	cuerpoRaw: string
): Promise<{ mensaje: Record<string, unknown>; detecciones: ReturnType<typeof leerMensaje> }> {
	await exigirVisible(id);
	const autor = await autorDePosta(id);
	if (autor && autor !== userId) {
		const { bloqueadoEntre } = await import('../../social/vinculos.ts');
		if (await bloqueadoEntre(userId, autor)) throw new HTTPException(403, { message: 'Prohibido' });
	}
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
	// SOC-06: avisa al autor y a cada participante del hilo, sin autoaviso
	// (notificar() ya filtra uno mismo, bloqueados y silenciados).
	try {
		const { notificar } = await import('../../social/notificaciones.ts');
		const hilos = await orm()
			.select({ authorId: postaMensajes.authorId })
			.from(postaMensajes)
			.where(eq(postaMensajes.postaId, id));
		const destinos = new Set<string>();
		if (autor && autor !== userId) destinos.add(autor);
		for (const h of hilos) if (h.authorId !== userId) destinos.add(h.authorId);
		for (const d of destinos)
			await notificar({ destinatario: d, tipo: 'mensaje_posta', actor: userId, objetoTipo: 'posta', objetoId: id, agrupaClave: `msg:${id}` });
	} catch { /* el mensaje ya quedó */ }
	return { mensaje: msg as Record<string, unknown>, detecciones: leerMensaje(cuerpo) };
}

// Edita el propio mensaje dentro de los 15 minutos; ajeno → 403 (sin oráculo:
// el recurso es público para quien ve la posta). MOD-02 no existe → editar
// ajeno por moderación queda TODO.
export async function editarMensaje(
	userId: string,
	id: string,
	mensajeId: string,
	cuerpoRaw: string
): Promise<Record<string, unknown>> {
	await exigirVisible(id);
	const filas = await orm()
		.select()
		.from(postaMensajes)
		.where(and(eq(postaMensajes.id, mensajeId), eq(postaMensajes.postaId, id)))
		.limit(1);
	const fila = filas[0];
	if (!fila) throw new HTTPException(404, { message: 'No encontrado' });
	if (fila.authorId !== userId) throw new HTTPException(403, { message: 'Prohibido' });
	const cuerpo = cuerpoRaw.trim();
	if (!cuerpo || [...cuerpo].length > 1000)
		throw new HTTPException(400, {
			message: 'Datos inválidos: ' + 'el cuerpo mide 1 a 1000 caracteres'
		});
	const creada = new Date(fila.createdAt).getTime();
	if (Number.isFinite(creada) && Date.now() - creada > 15 * 60 * 1000)
		throw new HTTPException(400, { message: 'Datos inválidos: fuera del plazo de edición (15 minutos)' });
	const upd = await orm()
		.update(postaMensajes)
		.set({ cuerpo })
		.where(eq(postaMensajes.id, mensajeId))
		.returning({
			id: postaMensajes.id,
			author_id: postaMensajes.authorId,
			cuerpo: postaMensajes.cuerpo,
			created_at: postaMensajes.createdAt
		});
	const msg = upd[0];
	if (!msg) throw new HTTPException(404, { message: 'No encontrado' });
	return msg as Record<string, unknown>;
}

// Borra el propio mensaje (baja física: sin columnas de borrado en el schema);
// ajeno → 403. MOD-02/SOC-05 no existen → ocultar ajeno queda TODO.
export async function borrarMensaje(userId: string, id: string, mensajeId: string): Promise<void> {
	await exigirVisible(id);
	const filas = await orm()
		.select({ id: postaMensajes.id, authorId: postaMensajes.authorId })
		.from(postaMensajes)
		.where(and(eq(postaMensajes.id, mensajeId), eq(postaMensajes.postaId, id)))
		.limit(1);
	const fila = filas[0];
	if (!fila) throw new HTTPException(404, { message: 'No encontrado' });
	if (fila.authorId !== userId) throw new HTTPException(403, { message: 'Prohibido' });
	await orm().delete(postaMensajes).where(eq(postaMensajes.id, mensajeId));
}

// Fija el encuentro (solo participantes): items date+attribute y constancia en el chat.
export async function fijarEncuentro(
	userId: string,
	id: string,
	lugarRaw: string,
	cuandoRaw: string
): Promise<Record<string, unknown>> {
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
