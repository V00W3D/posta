// TYPE: Functional
// ROLE: Servicio único de mensajes directos entre dos usuarios (contexto directo).
// RESPONSIBILITY: Conversar en privado con bandeja, lecturas, edición y borrado propios.
// MAIN OPERATION: enviar/listaBandeja/listarChat/aceptarSolicitudConv/rechazarSolicitudConv/marcarLeido/editar/borrar/ocultar/silenciar; ajeno siempre 404.

import { and, asc, desc, eq, gt, lt, or, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../config/pgsql.ts';
import { conversaciones, conversacionEstado, conversacionLecturas, postaMensajes, users } from '../../schema.ts';
import { validarCuerpo, editarConPlazo, borrarPropio } from './mensajeria.ts';

// Propósito: un solo lugar para directos; comparte tabla mensajes con posta
// (contexto_tipo directo, contexto_id = conversacion.id). Si falla, nada se guarda.
// Cadena: POST /mensajes/directos/:username → valida → guarda → notifica → lector lee.

// Par ordenado: el menor primero (respeta CHECK a_id < b_id).
function par(a: string, b: string): [string, string] {
	return a < b ? [a, b] : [b, a];
}

async function idVivoPorUsername(username: string): Promise<{ id: string }> {
	const filas = await orm()
		.select({ id: users.id })
		.from(users)
		.where(sql`lower(${users.username}) = lower(${username}) AND ${users.deleted} = false`)
		.limit(1);
	if (!filas[0]) throw new HTTPException(404, { message: 'No encontrado' });
	return { id: filas[0].id };
}

// PRIV-02 + SOC-02: ¿puede `origen` escribirle a `destino`? Bloqueo en cualquier
// sentido o mensajes_de=nadie → no. seguidos → solo si destino sigue a origen
// (aceptado). Mismo 403 genérico sin decir la causa.
export async function puedeEscribir(origenId: string, destinoId: string): Promise<boolean> {
	if (origenId === destinoId) return false;
	const { bloqueadoEntre } = await import('./vinculos.ts');
	if (await bloqueadoEntre(origenId, destinoId)) return false;
	const { leerAjustes } = await import('../../api/modules/auth/settings.ts');
	const aj = await leerAjustes(destinoId);
	if (aj.mensajes_de === 'nadie') return false;
	if (aj.mensajes_de === 'seguidos') {
		const { vinculos } = await import('../../schema.ts');
		const f = await orm()
			.select({ id: vinculos.id })
			.from(vinculos)
			.where(
				and(
					eq(vinculos.origenId, destinoId),
					eq(vinculos.destinoId, origenId),
					eq(vinculos.tipo, 'sigue'),
					eq(vinculos.estado, 'aceptado')
				)
			)
			.limit(1);
		if (!f[0]) return false;
	}
	return true;
}

async function conversacionDe(a: string, b: string): Promise<{ id: string } | null> {
	const [x, y] = par(a, b);
	const f = await orm()
		.select({ id: conversaciones.id })
		.from(conversaciones)
		.where(and(eq(conversaciones.aId, x), eq(conversaciones.bId, y)))
		.limit(1);
	return f[0] ?? null;
}

async function conversacionOCrear(a: string, b: string): Promise<{ id: string }> {
	const [x, y] = par(a, b);
	const ins = await orm()
		.insert(conversaciones)
		.values({ aId: x, bId: y })
		.onConflictDoNothing()
		.returning({ id: conversaciones.id });
	if (ins[0]) return { id: ins[0].id };
	const ex = await conversacionDe(a, b);
	if (!ex) throw new HTTPException(500, { message: 'Error interno del servidor' });
	return ex;
}

// ¿pertenece el usuario a la conversación? Si no → 404 sin oráculo.
async function exigirPropia(convId: string, userId: string): Promise<{ otroId: string }> {
	const f = await orm().select().from(conversaciones).where(eq(conversaciones.id, convId)).limit(1);
	const c = f[0];
	if (!c || (c.aId !== userId && c.bId !== userId))
		throw new HTTPException(404, { message: 'No encontrado' });
	return { otroId: c.aId === userId ? c.bId : c.aId };
}

function validarCuerpoLocal(raw: string): string {
	return validarCuerpo(raw);
}

export async function enviarDirecto(origenId: string, username: string, cuerpoRaw: string) {
	const dest = await idVivoPorUsername(username);
	if (!(await puedeEscribir(origenId, dest.id)))
		throw new HTTPException(403, { message: 'Esta cuenta no acepta mensajes' });
	// SOC-12: hasta aceptar, el remitente no puede escribir más de un mensaje.
	const previa = await conversacionDe(origenId, dest.id);
	if (previa) {
		const pf = await orm().select().from(conversaciones).where(eq(conversaciones.id, previa.id)).limit(1);
		const sol = (pf[0] as unknown as { solicitadaPor?: string | null } | undefined)?.solicitadaPor ?? null;
		if (sol === origenId)
			throw new HTTPException(403, { message: 'La solicitud sigue pendiente: esperá la respuesta para seguir escribiendo' });
	}
	const cuerpo = validarCuerpoLocal(cuerpoRaw);
	const conv = await conversacionOCrear(origenId, dest.id);
	// Solicitud: si el destino no sigue al origen y el destino nunca respondió
	// en esta conversación, queda como solicitud hasta que responde.
	try {
		const { vinculos } = await import('../../schema.ts');
		const sigue = await orm()
			.select({ id: vinculos.id })
			.from(vinculos)
			.where(and(eq(vinculos.origenId, dest.id), eq(vinculos.destinoId, origenId), eq(vinculos.tipo, 'sigue'), eq(vinculos.estado, 'aceptado')))
			.limit(1);
		const fila = await orm().select().from(conversaciones).where(eq(conversaciones.id, conv.id)).limit(1);
		const c = fila[0] as unknown as { solicitadaPor?: string | null } | undefined;
		if (c?.solicitadaPor && c.solicitadaPor !== origenId) {
			await orm().update(conversaciones).set({ solicitadaPor: null }).where(eq(conversaciones.id, conv.id));
		} else if (!sigue[0] && !c?.solicitadaPor) {
			const resp = await orm()
				.select({ id: postaMensajes.id })
				.from(postaMensajes)
				.where(and(eq(postaMensajes.contextoTipo, 'directo'), eq(postaMensajes.contextoId, conv.id), eq(postaMensajes.authorId, dest.id), sql`${postaMensajes.deletedAt} IS NULL`))
				.limit(1);
			if (!resp[0]) await orm().update(conversaciones).set({ solicitadaPor: origenId }).where(eq(conversaciones.id, conv.id));
		}
	} catch { /* la solicitud es secundaria; el mensaje ya quedó */ }
	const ins = await orm()
		.insert(postaMensajes)
		.values({ contextoTipo: 'directo', contextoId: conv.id, authorId: origenId, cuerpo })
		.returning({ id: postaMensajes.id, cuerpo: postaMensajes.cuerpo, created_at: postaMensajes.createdAt });
	const msg = ins[0];
	if (!msg) throw new HTTPException(500, { message: 'Error interno del servidor' });
	await orm().update(conversaciones).set({ ultimoMensajeAt: sql`now()` }).where(eq(conversaciones.id, conv.id));
	// Reaparece en la bandeja de ambos al haber actividad nueva.
	await orm()
		.insert(conversacionEstado)
		.values([
			{ conversacionId: conv.id, userId: origenId, oculta: false },
			{ conversacionId: conv.id, userId: dest.id, oculta: false }
		])
		.onConflictDoNothing();
	try {
		const { notificar } = await import('./notificaciones.ts');
		await notificar({
			destinatario: dest.id,
			tipo: 'mensaje_directo',
			actor: origenId,
			objetoTipo: 'conversacion',
			objetoId: conv.id,
			agrupaClave: `dm:${conv.id}`
		});
	} catch { /* el mensaje ya quedó */ }
	// INFRA-04: el aviso ya publica; el cuerpo del mensaje va directo también.
	try {
		const { publicar } = await import('../eventos/eventos.ts');
		await publicar(dest.id, { tipo: 'mensaje', datos: { conversacion_id: conv.id, mensaje_id: msg.id, cuerpo: msg.cuerpo } });
		// "escribiendo…" lo manda el cliente por HTTP normal (queda en el canal como tipo aparte si se usa).
	} catch { /* el mensaje ya quedó */ }
	return { conversacion_id: conv.id, ...(msg as Record<string, unknown>) };
}

// Bandeja propia: última actividad primero, con último mensaje y no leídos.
// Cursor por fecha: `antes` (ISO) trae conversaciones con actividad anterior.
export async function listaBandeja(userId: string, limit = 20, antes?: string | null) {
	const lim = Math.min(50, Math.max(1, limit));
	const cond = antes
		? and(
				or(eq(conversaciones.aId, userId), eq(conversaciones.bId, userId)),
				lt(conversaciones.ultimoMensajeAt, new Date(antes))
			)
		: or(eq(conversaciones.aId, userId), eq(conversaciones.bId, userId));
	const convs = await orm()
		.select()
		.from(conversaciones)
		.where(cond as never)
		.orderBy(desc(conversaciones.ultimoMensajeAt))
		.limit(lim + 1);
	const tieneMas = convs.length > lim;
	const pagina = convs.slice(0, lim);
	const estados = await orm()
		.select()
		.from(conversacionEstado)
		.where(eq(conversacionEstado.userId, userId));
	const estPorConv = new Map(estados.map((e) => [e.conversacionId, e]));
	const lecturas = await orm()
		.select()
		.from(conversacionLecturas)
		.where(eq(conversacionLecturas.userId, userId));
	const leiPorConv = new Map(lecturas.map((l) => [l.conversacionId, l.leidoHasta]));
	const items: Record<string, unknown>[] = [];
	for (const c of pagina) {
		const est = estPorConv.get(c.id);
		if (est?.oculta) continue;
		const otroId = c.aId === userId ? c.bId : c.aId;
		const ou = await orm()
			.select({ username: users.username, fotoUrl: users.fotoUrl })
			.from(users)
			.where(eq(users.id, otroId))
			.limit(1);
		const ultimo = await orm()
			.select({ cuerpo: postaMensajes.cuerpo, created_at: postaMensajes.createdAt, author_id: postaMensajes.authorId })
			.from(postaMensajes)
			.where(and(eq(postaMensajes.contextoTipo, 'directo'), eq(postaMensajes.contextoId, c.id), sql`${postaMensajes.deletedAt} IS NULL`))
			.orderBy(desc(postaMensajes.createdAt), desc(postaMensajes.id))
			.limit(1);
		const hasta = leiPorConv.get(c.id);
		const nq = await orm()
			.select({ n: sql<string>`COUNT(*)`.as('n') })
			.from(postaMensajes)
			.where(
				and(
					eq(postaMensajes.contextoTipo, 'directo'),
					eq(postaMensajes.contextoId, c.id),
					sql`${postaMensajes.deletedAt} IS NULL`,
					sql`${postaMensajes.authorId} <> ${userId}`,
					hasta ? gt(postaMensajes.createdAt, hasta) : sql`TRUE`
				)
			);
		items.push({
			conversacion_id: c.id,
			con: ou[0] ?? null,
			ultimo_mensaje: ultimo[0] ?? null,
			no_leidos: Number(nq[0]?.n ?? 0),
			silenciada: est?.silenciada ?? false,
			solicitud: (c as unknown as { solicitadaPor?: string | null }).solicitadaPor != null,
			ultimo_mensaje_at: c.ultimoMensajeAt
		});
	}
	return { conversaciones: items, tiene_mas: tieneMas };
}

// Chat de una conversación: cursor por fecha (`antes`), más nuevos al final.
export async function listarChat(userId: string, convId: string, limit = 50, antes?: string | null) {
	const { otroId } = await exigirPropia(convId, userId);
	const lim = Math.min(100, Math.max(1, limit));
	const cond = antes
		? and(
				eq(postaMensajes.contextoTipo, 'directo'),
				eq(postaMensajes.contextoId, convId),
				sql`${postaMensajes.deletedAt} IS NULL`,
				lt(postaMensajes.createdAt, new Date(antes))
			)
		: and(
				eq(postaMensajes.contextoTipo, 'directo'),
				eq(postaMensajes.contextoId, convId),
				sql`${postaMensajes.deletedAt} IS NULL`
			);
	const filas = await orm()
		.select({ id: postaMensajes.id, author_id: postaMensajes.authorId, cuerpo: postaMensajes.cuerpo, editado_at: postaMensajes.editadoAt, created_at: postaMensajes.createdAt })
		.from(postaMensajes)
		.where(cond as never)
		.orderBy(asc(postaMensajes.createdAt), asc(postaMensajes.id))
		.limit(lim + 1);
	const fila = await orm().select().from(conversaciones).where(eq(conversaciones.id, convId)).limit(1);
	const sol = (fila[0] as unknown as { solicitadaPor?: string | null } | undefined)?.solicitadaPor ?? null;
	// SOC-11 CU-SOC-11-01 postcondición: abrir el hilo deja los mensajes leídos.
	await orm()
		.insert(conversacionLecturas)
		.values({ conversacionId: convId, userId, leidoHasta: sql`now()` })
		.onConflictDoNothing();
	await orm()
		.update(conversacionLecturas)
		.set({ leidoHasta: sql`now()` })
		.where(and(eq(conversacionLecturas.conversacionId, convId), eq(conversacionLecturas.userId, userId)));
	return { mensajes: filas.slice(0, lim) as Record<string, unknown>[], tiene_mas: filas.length > lim, solicitud: sol != null, solicitada_por_mi: sol === userId, con: otroId };
}

export async function marcarLeido(userId: string, convId: string): Promise<void> {	await exigirPropia(convId, userId);
	await orm()
		.insert(conversacionLecturas)
		.values({ conversacionId: convId, userId, leidoHasta: sql`now()` })
		.onConflictDoNothing();
	await orm()
		.update(conversacionLecturas)
		.set({ leidoHasta: sql`now()` })
		.where(and(eq(conversacionLecturas.conversacionId, convId), eq(conversacionLecturas.userId, userId)));
}

export async function editarDirecto(userId: string, mensajeId: string, cuerpoRaw: string) {
	const f = await orm().select().from(postaMensajes).where(eq(postaMensajes.id, mensajeId)).limit(1);
	const m = f[0];
	if (!m || m.contextoTipo !== 'directo' || m.deletedAt) throw new HTTPException(404, { message: 'No encontrado' });
	await exigirPropia(m.contextoId, userId);
	return editarConPlazo(mensajeId, userId, cuerpoRaw, { contexto: 'directo', ajeno: 404 });
}

export async function borrarDirecto(userId: string, mensajeId: string): Promise<void> {
	const f = await orm().select().from(postaMensajes).where(eq(postaMensajes.id, mensajeId)).limit(1);
	const m = f[0];
	if (!m || m.contextoTipo !== 'directo' || m.deletedAt) throw new HTTPException(404, { message: 'No encontrado' });
	await exigirPropia(m.contextoId, userId);
	return borrarPropio(mensajeId, userId, { contexto: 'directo', ajeno: 404 });
}

// Acepta la solicitud pendiente: solo quien la recibió (solicitadaPor != me).
// Limpia solicitadaPor; el remitente puede volver a escribir.
export async function aceptarSolicitudConv(userId: string, convId: string): Promise<void> {
	const { otroId } = await exigirPropia(convId, userId);
	void otroId;
	const fila = await orm().select().from(conversaciones).where(eq(conversaciones.id, convId)).limit(1);
	const sol = (fila[0] as unknown as { solicitadaPor?: string | null } | undefined)?.solicitadaPor ?? null;
	if (!sol) throw new HTTPException(404, { message: 'No encontrado' });
	if (sol === userId) throw new HTTPException(409, { message: 'No podés aceptar tu propia solicitud' });
	await orm().update(conversaciones).set({ solicitadaPor: null }).where(eq(conversaciones.id, convId));
}

// Rechaza la solicitud: la descarta y la oculta de la bandeja de quien rechaza.
export async function rechazarSolicitudConv(userId: string, convId: string): Promise<void> {
	const { otroId } = await exigirPropia(convId, userId);
	void otroId;
	const fila = await orm().select().from(conversaciones).where(eq(conversaciones.id, convId)).limit(1);
	const sol = (fila[0] as unknown as { solicitadaPor?: string | null } | undefined)?.solicitadaPor ?? null;
	if (!sol) throw new HTTPException(404, { message: 'No encontrado' });
	if (sol === userId) throw new HTTPException(409, { message: 'No podés rechazar tu propia solicitud' });
	await orm().update(conversaciones).set({ solicitadaPor: null }).where(eq(conversaciones.id, convId));
	await estadoConversacion(userId, convId, { oculta: true });
}

export async function estadoConversacion(userId: string, convId: string, parche: { silenciada?: boolean; oculta?: boolean }): Promise<void> {
	await exigirPropia(convId, userId);
	await orm()
		.insert(conversacionEstado)
		.values({ conversacionId: convId, userId, silenciada: parche.silenciada ?? false, oculta: parche.oculta ?? false })
		.onConflictDoNothing();
	const set: Record<string, unknown> = {};
	if (parche.silenciada !== undefined) set['silenciada'] = parche.silenciada;
	if (parche.oculta !== undefined) set['oculta'] = parche.oculta;
	if (Object.keys(set).length)
		await orm()
			.update(conversacionEstado)
			.set(set as never)
			.where(and(eq(conversacionEstado.conversacionId, convId), eq(conversacionEstado.userId, userId)));
}
