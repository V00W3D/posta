// TYPE: Functional
// ROLE: Lógica compartida de social (vínculos, avisos, directos y reglas de cuerpo).
// RESPONSIBILITY: Operaciones que usan los endpoints de social y otros módulos (seguir, avisar, conversar).
// MAIN OPERATION: vincular/estadoDe/bloqueadoEntre + notificar + directos + validarCuerpo/editarConPlazo/borrarPropio.

import { and, asc, count, desc, eq, gt, isNull, lt, or, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { MENSAJE_LIMITS } from "posta-shared";
import { orm } from "../../../config/pgsql.ts";
import { conversaciones, conversacionEstado, conversacionLecturas, notificaciones, postaMensajes, users, vinculos } from "../../../schema.ts";

// Propósito: una sola regla de cuerpo/edición/borrado para los tres contextos;
// cambia el contexto, no la lógica. Si falla, nada se guarda.
export const validarCuerpo = (raw: string): string => {
	const cuerpo = raw.trim();
	if (!cuerpo || [...cuerpo].length < MENSAJE_LIMITS.cuerpo.min || [...cuerpo].length > MENSAJE_LIMITS.cuerpo.max)
		throw new HTTPException(400, { message: `Datos inválidos: el cuerpo mide ${MENSAJE_LIMITS.cuerpo.min} a ${MENSAJE_LIMITS.cuerpo.max} caracteres` });
	return cuerpo;
}

export const editarConPlazo = async (
	mensajeId: string,
	userId: string,
	cuerpoRaw: string,
	op: { contexto?: 'posta' | 'directo' | 'grupo'; contextoId?: string; ajeno?: 403 | 404; admin?: boolean } = {}
): Promise<Record<string, unknown>> => {
	const cuerpo = validarCuerpo(cuerpoRaw);
	const f = await orm().select().from(postaMensajes).where(eq(postaMensajes.id, mensajeId)).limit(1);
	const m = f[0];
	const codigo = op.ajeno ?? 404;
	if (!m || m.deletedAt) throw new HTTPException(404, { message: 'No encontrado' });
	if (op.contexto && m.contextoTipo !== op.contexto) throw new HTTPException(404, { message: 'No encontrado' });
	if (op.contextoId && m.contextoId !== op.contextoId) throw new HTTPException(404, { message: 'No encontrado' });
	// Moderación (admin): edita ajeno sin plazo; el resto respeta autoría y 15 minutos.
	if (m.authorId !== userId && !op.admin) throw new HTTPException(codigo, { message: codigo === 404 ? 'No encontrado' : 'Prohibido' });
	if (!op.admin && Date.now() - new Date(m.createdAt).getTime() > 15 * 60 * 1000)
		throw new HTTPException(400, { message: 'Datos inválidos: fuera del plazo de edición (15 minutos)' });
	const upd = await orm()
		.update(postaMensajes)
		.set({ cuerpo, editadoAt: sql`now()` })
		.where(eq(postaMensajes.id, mensajeId))
		.returning({ id: postaMensajes.id, cuerpo: postaMensajes.cuerpo, editado_at: postaMensajes.editadoAt, created_at: postaMensajes.createdAt });
	return upd[0] as Record<string, unknown>;
}

export const borrarPropio = async (
	mensajeId: string,
	userId: string,
	op: { contexto?: 'posta' | 'directo' | 'grupo'; contextoId?: string; ajeno?: 403 | 404; fisico?: boolean; admin?: boolean } = {}
): Promise<void> => {
	const f = await orm().select().from(postaMensajes).where(eq(postaMensajes.id, mensajeId)).limit(1);
	const m = f[0];
	const codigo = op.ajeno ?? 404;
	if (!m || m.deletedAt) throw new HTTPException(404, { message: 'No encontrado' });
	if (op.contexto && m.contextoTipo !== op.contexto) throw new HTTPException(404, { message: 'No encontrado' });
	if (op.contextoId && m.contextoId !== op.contextoId) throw new HTTPException(404, { message: 'No encontrado' });
	// Moderación (admin): borra ajeno; el resto solo lo propio.
	if (m.authorId !== userId && !op.admin) throw new HTTPException(codigo, { message: codigo === 404 ? 'No encontrado' : 'Prohibido' });
	if (op.fisico)
		await orm().delete(postaMensajes).where(eq(postaMensajes.id, mensajeId));
	else
		await orm().update(postaMensajes).set({ deletedAt: sql`now()`, deleted: true }).where(eq(postaMensajes.id, mensajeId));
}

// Propósito: avisar una sola vez por evento y juntar los parecidos en la
// misma agrupa_clave. Si falla, el aviso no existe (el evento igual pasó).
// PRIV-02 NO existe: sin user_ajustes → se respeta solo si la tabla existe
// (comentario, no rama). MOD-02 NO existe: tipo moderacion se omite emitir.
// INFRA-02 NO existe: retención 90d la hará un job (pendiente).
export const TIPOS_NOTIF = [
	'seguidor_nuevo',
	'solicitud_seguimiento',
	'solicitud_aceptada',
	'adhesion',
	'mensaje_posta',
	'mensaje_directo',
	'resuelta',
	'invitacion_grupo',
	'solicitud_grupo',
	'moderacion',
	'datos_listos'
] as const;

export type TipoNotif = (typeof TIPOS_NOTIF)[number];

export type NotificarInput = {
	destinatario: string;
	tipo: TipoNotif;
	actor?: string | null;
	objetoTipo?: string | null;
	objetoId?: string | null;
	agrupaClave?: string | null;
}

export const notificar = async (inp: NotificarInput): Promise<{ id: string } | null> => {
	// No uno mismo.
	if (inp.actor && inp.actor === inp.destinatario) return null;
	// Bloqueados/silenciados en cualquier sentido no reciben ni provocan.
	if (inp.actor) {
		if (await bloqueadoEntre(inp.destinatario, inp.actor)) return null;
		const sil = await silenciadosDe(inp.destinatario);
		if (sil.has(inp.actor)) return null;
	}
	// PRIV-01: no avisar sobre postas que el destinatario no puede ver.
	if (inp.objetoTipo === 'posta' && inp.objetoId) {
		try {
			const { postaDetallePorId } = await import('../postas/common.ts');
			const { puedeVer } = await import('../../visibility.ts');
			const r = await postaDetallePorId(inp.objetoId);
			if (!r) return null;
			const ok = await puedeVer(inp.destinatario, {
				authorId: (r as unknown as Record<string, string>).author_id,
				visibilidad: ((r as unknown as Record<string, string>).visibilidad as string) ?? 'publica',
				grupoId: ((r as unknown as Record<string, string>).grupo_id as string) ?? null,
				autorVisibilidad: ((r as unknown as Record<string, string>).autor_visibilidad as string) ?? 'publico',
				grupoVisibilidad: ((r as unknown as Record<string, string>).grupo_visibilidad as string) ?? 'publico'
			});
			if (!ok) return null;
		} catch { return null; }
	}
	// PRIV-02: respeta la preferencia de avisos del destinatario (false = no avisar).
	const { leerAjustes } = await import('../auth/settings.ts');
	try {
		const aj = await leerAjustes(inp.destinatario);
		if (aj.avisos[inp.tipo as keyof typeof aj.avisos] === false) return null;
	} catch { /* defaults = avisar */ }
	const clave = inp.agrupaClave ?? null;
	// Agrupación: si hay un aviso sin leer con la misma clave, no se duplica
	// (se deja el existente; el contador ya lo refleja).
	if (clave) {
		const prev = await orm()
			.select({ id: notificaciones.id })
			.from(notificaciones)
			.where(
				and(
					eq(notificaciones.userId, inp.destinatario),
					eq(notificaciones.agrupaClave, clave),
					isNull(notificaciones.leidaAt)
				)
			)
			.limit(1);
		if (prev[0]) return { id: prev[0].id };
	}
	const ins = await orm()
		.insert(notificaciones)
		.values({
			userId: inp.destinatario,
			tipo: inp.tipo,
			actorId: inp.actor ?? null,
			objetoTipo: inp.objetoTipo ?? null,
			objetoId: inp.objetoId ?? null,
			agrupaClave: clave
		})
		.returning({ id: notificaciones.id });
	const row = ins[0];
	// INFRA-04: tiempo real best-effort (nunca rompe el aviso).
	try {
		const { publicar } = await import('../../../api/modules/eventos/hub.ts');
		await publicar(inp.destinatario, { tipo: 'aviso', datos: { aviso_id: row?.id ?? null, tipo: inp.tipo, actor: inp.actor ?? null, objeto_tipo: inp.objetoTipo ?? null, objeto_id: inp.objetoId ?? null } });
	} catch { /* el aviso ya quedó */ }
	return row ? { id: row.id } : null;
}

export const contarSinLeer = async (userId: string): Promise<number> => {
	const r = await orm()
		.select({ n: count() })
		.from(notificaciones)
		.where(and(eq(notificaciones.userId, userId), isNull(notificaciones.leidaAt)));
	return Number(r[0]?.n ?? 0);
}

export const listarNotifs = async (userId: string, limit: number, offset: number) => {
	return orm()
		.select({
			id: notificaciones.id,
			tipo: notificaciones.tipo,
			actor_id: notificaciones.actorId,
			objeto_tipo: notificaciones.objetoTipo,
			objeto_id: notificaciones.objetoId,
			leida: notificaciones.leidaAt,
			created_at: notificaciones.createdAt
		})
		.from(notificaciones)
		.where(eq(notificaciones.userId, userId))
		.orderBy(desc(notificaciones.createdAt))
		.limit(limit)
		.offset(offset);
}

// Propósito: seguir y marcar cercano con las mismas reglas; cercano exige
// seguir previo y no notifica. Si falla, el vínculo no existe.
// SOC-02: cuenta privada (ajustes.cuenta_privada) → estado pendiente +
// aceptar/rechazar + aviso solicitud_seguimiento; pública → sigue + aviso
// seguidor_nuevo. Predicado único bloqueadoEntre + bloquear/silenciar (sin notificar).

const destinoPorUsername = async (username: string): Promise<{ id: string; deleted: boolean }> => {
	const filas = await orm()
		.select({ id: users.id, deleted: users.deleted })
		.from(users)
		.where(sql`lower(${users.username}) = lower(${username})`)
		.limit(1);
	const row = filas[0];
	// Baja oculta vínculos: cuenta borrada o inexistente se ve igual (404).
	if (!row || row.deleted) throw new HTTPException(404, { message: 'No encontrado' });
	return { id: row.id, deleted: row.deleted };
}

export const vincular = async (origenId: string, username: string, tipo: 'sigue' | 'cercano'): Promise<{ estado: string; cercano: boolean }> => {
	const dest = await destinoPorUsername(username);
	if (dest.id === origenId) throw new HTTPException(400, { message: 'Datos inválidos: no podés seguirte a vos mismo' });
	if (await bloqueadoEntre(origenId, dest.id)) throw new HTTPException(404, { message: 'No encontrado' });
	if (tipo === 'cercano') {
		const previo = await orm()
			.select({ id: vinculos.id })
			.from(vinculos)
			.where(and(eq(vinculos.origenId, origenId), eq(vinculos.destinoId, dest.id), eq(vinculos.tipo, 'sigue')))
			.limit(1);
		if (!previo[0]) throw new HTTPException(400, { message: 'Datos inválidos: seguí a la cuenta antes de marcarla como cercana' });
		await orm().insert(vinculos).values({ origenId, destinoId: dest.id, tipo, estado: 'aceptado' }).onConflictDoNothing();
		return { estado: 'sigue', cercano: true };
	}
	await orm().insert(vinculos).values({ origenId, destinoId: dest.id, tipo: 'sigue', estado: 'aceptado' }).onConflictDoNothing();
	const { leerAjustes } = await import('../auth/settings.ts');
	const aj = await leerAjustes(dest.id);
	if (aj.cuenta_privada) {
		await orm()
			.insert(vinculos)
			.values({ origenId, destinoId: dest.id, tipo: 'sigue', estado: 'pendiente' })
			.onConflictDoUpdate({ target: [vinculos.origenId, vinculos.destinoId, vinculos.tipo], set: { estado: 'pendiente' } });
		try {
			await notificar({ destinatario: dest.id, tipo: 'solicitud_seguimiento', actor: origenId, agrupaClave: `sol:${dest.id}:${origenId}` });
		} catch { /* el vínculo ya quedó */ }
		return { estado: 'pendiente', cercano: false };
	}
	return { estado: 'sigue', cercano: await esCercano(origenId, dest.id) };
}

export const desvincular = async (origenId: string, username: string, tipo: 'sigue' | 'cercano'): Promise<void> => {
	const filas = await orm()
		.select({ id: users.id })
		.from(users)
		.where(sql`lower(${users.username}) = lower(${username})`)
		.limit(1);
	if (!filas[0]) throw new HTTPException(404, { message: 'No encontrado' });
	if (tipo === 'sigue') {
		await orm().delete(vinculos).where(and(eq(vinculos.origenId, origenId), eq(vinculos.destinoId, filas[0].id), eq(vinculos.tipo, 'sigue')));
		// Al dejar de seguir se cae el cercano (lista de confianza solo sobre seguidos).
		await orm().delete(vinculos).where(and(eq(vinculos.origenId, origenId), eq(vinculos.destinoId, filas[0].id), eq(vinculos.tipo, 'cercano')));
		return;
	}
	await orm().delete(vinculos).where(and(eq(vinculos.origenId, origenId), eq(vinculos.destinoId, filas[0].id), eq(vinculos.tipo, 'cercano')));
}

const esCercano = async (origenId: string, destinoId: string): Promise<boolean> => {
	const filas = await orm()
		.select({ id: vinculos.id })
		.from(vinculos)
		.where(and(eq(vinculos.origenId, origenId), eq(vinculos.destinoId, destinoId), eq(vinculos.tipo, 'cercano')))
		.limit(1);
	return Boolean(filas[0]);
}

// Estado visible: sigue|pendiente|ninguno + flag cercano. Sin sesión o con
// cuenta borrada → ninguno (baja oculta vínculos, sin borrar hasta la purga).
export const estadoDe = async (origenId: string | null, username: string): Promise<{ estado: string; cercano: boolean }> => {
	const filas = await orm()
		.select({ id: users.id, deleted: users.deleted })
		.from(users)
		.where(sql`lower(${users.username}) = lower(${username})`)
		.limit(1);
	const row = filas[0];
	if (!row || row.deleted) throw new HTTPException(404, { message: 'No encontrado' });
	if (!origenId) return { estado: 'ninguno', cercano: false };
	const v = await orm()
		.select({ tipo: vinculos.tipo, estado: vinculos.estado })
		.from(vinculos)
		.where(and(eq(vinculos.origenId, origenId), eq(vinculos.destinoId, row.id)));
	let estado = 'ninguno';
	let cercano = false;
	for (const r of v) {
		if (r.tipo === 'sigue') estado = r.estado === 'pendiente' ? 'pendiente' : 'sigue';
		if (r.tipo === 'cercano') cercano = true;
	}
	return { estado, cercano };
}

// Política seguir: quién puede seguir a quién (hoy todos, salvo uno mismo y borrados).
export const puedeSeguir = (origenId: string, destinoId: string): boolean => {
	return origenId !== destinoId && Boolean(destinoId);
}

// Predicado único de bloqueo (SOC-02): true si hay vínculo bloqueo en
// cualquier sentido entre a y b. Lo usan perfil/postas/adherir/mensajes/
// invitar/seguir/buscar/mapa; nadie reescribe la comparación.
export const bloqueadoEntre = async (a: string, b: string): Promise<boolean> => {
	if (a === b) return false;
	const todas = await orm()
		.select({ origenId: vinculos.origenId, destinoId: vinculos.destinoId })
		.from(vinculos)
		.where(and(eq(vinculos.tipo, 'bloqueo'), or(eq(vinculos.origenId, a), eq(vinculos.destinoId, a))))
		.limit(1000);
	for (const r of todas) {
		if ((r.origenId === a && r.destinoId === b) || (r.origenId === b && r.destinoId === a)) return true;
	}
	return false;
}

// Ids silenciados por el visor (para filtrar feed/avisos propios).
export const silenciadosDe = async (userId: string): Promise<Set<string>> => {
	const filas = await orm()
		.select({ destinoId: vinculos.destinoId })
		.from(vinculos)
		.where(and(eq(vinculos.origenId, userId), eq(vinculos.tipo, 'silencio')));
	return new Set(filas.map((f) => f.destinoId));
}

export const silenciadosUsernames = async (userId: string): Promise<Array<{ username: string }>> => {
	const filas = await orm()
		.select({ username: users.username })
		.from(vinculos)
		.innerJoin(users, eq(users.id, vinculos.destinoId))
		.where(and(eq(vinculos.origenId, userId), eq(vinculos.tipo, 'silencio')));
	return filas;
}

// Ids bloqueados por el visor (para listas propias y filtrado).
export const bloqueadosDe = async (userId: string): Promise<Array<{ username: string }>> => {
	const filas = await orm()
		.select({ username: users.username })
		.from(vinculos)
		.innerJoin(users, eq(users.id, vinculos.destinoId))
		.where(and(eq(vinculos.origenId, userId), eq(vinculos.tipo, 'bloqueo')));
	return filas;
}

// Autores bloqueados en cualquier sentido (para excluir sus postas del visor).
export const bloqueadosCon = async (userId: string): Promise<Set<string>> => {
	const filas = await orm()
		.select({ origenId: vinculos.origenId, destinoId: vinculos.destinoId })
		.from(vinculos)
		.where(and(eq(vinculos.tipo, 'bloqueo'), or(eq(vinculos.origenId, userId), eq(vinculos.destinoId, userId))))
		.limit(5000);
	const out = new Set<string>();
	for (const r of filas) out.add(r.origenId === userId ? r.destinoId : r.origenId);
	return out;
}

const idPorUsernameVivo = async (username: string): Promise<string> => {
	const dest = await destinoPorUsername(username);
	return dest.id;
}

// Bloquear: borra sigue+cercano en ambos sentidos e inserta bloqueo. Idempotente, sin notificar.
export const bloquear = async (origenId: string, username: string): Promise<void> => {
	const destId = await idPorUsernameVivo(username);
	if (destId === origenId) throw new HTTPException(400, { message: 'Datos inválidos: no podés bloquearte a vos mismo' });
	await orm().delete(vinculos).where(
		and(or(and(eq(vinculos.origenId, origenId), eq(vinculos.destinoId, destId)), and(eq(vinculos.origenId, destId), eq(vinculos.destinoId, origenId))), or(eq(vinculos.tipo, 'sigue'), eq(vinculos.tipo, 'cercano')))
	);
	await orm().insert(vinculos).values({ origenId, destinoId: destId, tipo: 'bloqueo', estado: 'aceptado' }).onConflictDoNothing();
}

export const desbloquear = async (origenId: string, username: string): Promise<void> => {
	const filas = await orm().select({ id: users.id }).from(users).where(sql`lower(${users.username}) = lower(${username})`).limit(1);
	if (!filas[0]) throw new HTTPException(404, { message: 'No encontrado' });
	await orm().delete(vinculos).where(and(eq(vinculos.origenId, origenId), eq(vinculos.destinoId, filas[0].id), eq(vinculos.tipo, 'bloqueo')));
}

export const silenciar = async (origenId: string, username: string): Promise<void> => {
	const destId = await idPorUsernameVivo(username);
	if (destId === origenId) throw new HTTPException(400, { message: 'Datos inválidos: no podés silenciarte a vos mismo' });
	await orm().insert(vinculos).values({ origenId, destinoId: destId, tipo: 'silencio', estado: 'aceptado' }).onConflictDoNothing();
}

export const desilenciar = async (origenId: string, username: string): Promise<void> => {
	const filas = await orm().select({ id: users.id }).from(users).where(sql`lower(${users.username}) = lower(${username})`).limit(1);
	if (!filas[0]) throw new HTTPException(404, { message: 'No encontrado' });
	await orm().delete(vinculos).where(and(eq(vinculos.origenId, origenId), eq(vinculos.destinoId, filas[0].id), eq(vinculos.tipo, 'silencio')));
}

// SOC-03: listas y contadores. Propósito: exponer la red sigue/seguidos con
// una sola consulta agrupada para contar y paginado para listar. Si falla la
// privacidad, responde 404 sin oráculo. Sin PRIV-02 todo vínculo es aceptado.
// Entrada: username objetivo + visor opcional + limit/offset. Salida: perfiles
// públicos de cada renglón (reusa perfilPublicoDe) o conteos {seguidores, seguidos}.
const objetivoVivo = async (username: string): Promise<{ id: string; username: string; visibilidad: string }> => {
	const filas = await orm()
		.select({ id: users.id, username: users.username, visibilidad: users.visibilidad })
		.from(users)
		.where(sql`lower(${users.username}) = lower(${username}) AND ${users.deleted} = false`)
		.limit(1);
	if (!filas[0]) throw new HTTPException(404, { message: 'No encontrado' });
	return { id: filas[0].id, username: filas[0].username, visibilidad: filas[0].visibilidad ?? 'publico' };
}

// La red privada solo la ve quien la sigue (PRIV-01): dueño siempre, perfil
// privado nadie más, seguidores solo seguidores. Bloqueo en cualquier sentido → 404.
const redVisiblePara = async (visorId: string | null, objetivo: { id: string; visibilidad: string }): Promise<void> => {
	if (visorId && visorId !== objetivo.id) {
		if (await bloqueadoEntre(visorId, objetivo.id)) throw new HTTPException(404, { message: 'No encontrado' });
	}
	if (visorId === objetivo.id) return;
	const { perfilVisiblePara } = await import('../../visibility.ts');
	if (!(await perfilVisiblePara(visorId, { id: objetivo.id, visibilidad: objetivo.visibilidad })))
		throw new HTTPException(404, { message: 'No encontrado' });
}

export const contarRed = async (username: string, visorId: string | null = null): Promise<{ seguidores: number; seguidos: number }> => {
	const obj = await objetivoVivo(username);
	await redVisiblePara(visorId, obj);
	const excluidos = visorId ? await bloqueadosCon(visorId) : new Set<string>();
	const excl = [...excluidos];
	// Un solo round-trip: dos conteos agrupados sobre sigue/aceptado con el otro
	// extremo vivo (deleted=false) y fuera de bloqueados del visor.
	const base = [eq(vinculos.tipo, 'sigue'), eq(vinculos.estado, 'aceptado'), eq(users.deleted, false)] as const;
	const condSeguidores = excl.length > 0
		? and(...base, eq(vinculos.destinoId, obj.id), eq(users.id, vinculos.origenId), sql`${users.id} NOT IN (${sql.join(excl.map((e) => sql`${e}`), sql`, `)})`)
		: and(...base, eq(vinculos.destinoId, obj.id), eq(users.id, vinculos.origenId));
	const condSeguidos = excl.length > 0
		? and(...base, eq(vinculos.origenId, obj.id), eq(users.id, vinculos.destinoId), sql`${users.id} NOT IN (${sql.join(excl.map((e) => sql`${e}`), sql`, `)})`)
		: and(...base, eq(vinculos.origenId, obj.id), eq(users.id, vinculos.destinoId));
	const filas = await orm()
		.select({ seguidores: sql<number>`count(*) filter (where ${vinculos.destinoId} = ${obj.id})`, seguidos: sql<number>`count(*) filter (where ${vinculos.origenId} = ${obj.id})` })
		.from(vinculos)
		.innerJoin(users, sql`${users.id} = case when ${vinculos.destinoId} = ${obj.id} then ${vinculos.origenId} else ${vinculos.destinoId} end`)
		.where(or(condSeguidores, condSeguidos))
		.limit(1);
	const f = filas[0];
	return { seguidores: Number(f?.seguidores ?? 0), seguidos: Number(f?.seguidos ?? 0) };
}

export const listarRed = async (
	username: string,
	lado: 'seguidores' | 'seguidos',
	visorId: string | null,
	limit: number,
	offset: number
): Promise<Array<{ username: string; foto_url: string | null; bio: string | null; tipo_cuenta: string }>> => {
	const obj = await objetivoVivo(username);
	await redVisiblePara(visorId, obj);
	const excluidos = visorId ? await bloqueadosCon(visorId) : new Set<string>();
	const excl = [...excluidos];
	const col = lado === 'seguidores' ? vinculos.origenId : vinculos.destinoId;
	const fija = lado === 'seguidores' ? vinculos.destinoId : vinculos.origenId;
	// Filtro en SQL (bajas + bloqueados) antes de paginar: total y página coherentes, orden estable.
	const conds = [eq(vinculos.tipo, 'sigue'), eq(vinculos.estado, 'aceptado'), eq(fija, obj.id), eq(users.id, col), eq(users.deleted, false)];
	if (excl.length > 0) conds.push(sql`${users.id} NOT IN (${sql.join(excl.map((e) => sql`${e}`), sql`, `)})`);
	const filas = await orm()
		.select({ username: users.username, fotoUrl: users.fotoUrl, bio: users.bio, tipoCuenta: users.tipoCuenta })
		.from(vinculos)
		.innerJoin(users, eq(users.id, col))
		.where(and(...conds))
		.orderBy(users.username)
		.limit(limit)
		.offset(offset);
	const out = filas.map((f) => ({ username: f.username, foto_url: f.fotoUrl, bio: f.bio, tipo_cuenta: f.tipoCuenta }));
	return out;
}

// Solicitudes recibidas pendientes (cuenta privada: quien pide seguir espera aprobación).
export const solicitudesRecibidas = async (userId: string): Promise<Array<{ username: string }>> => {
	const filas = await orm()
		.select({ username: users.username })
		.from(vinculos)
		.innerJoin(users, eq(users.id, vinculos.origenId))
		.where(and(eq(vinculos.destinoId, userId), eq(vinculos.tipo, 'sigue'), eq(vinculos.estado, 'pendiente'), eq(users.deleted, false)));
	return filas;
}

// Acepta una solicitud pendiente (solo el destino): pendiente → aceptado + avisa.
export const aceptarSolicitud = async (duenoId: string, username: string): Promise<void> => {
	const dest = await destinoPorUsername(username);
	const r = await orm()
		.update(vinculos)
		.set({ estado: 'aceptado' })
		.where(and(eq(vinculos.origenId, dest.id), eq(vinculos.destinoId, duenoId), eq(vinculos.tipo, 'sigue'), eq(vinculos.estado, 'pendiente')))
		.returning({ id: vinculos.id });
	if (!r[0]) throw new HTTPException(404, { message: 'No encontrado' });
	try {
		await notificar({ destinatario: dest.id, tipo: 'solicitud_aceptada', actor: duenoId, agrupaClave: `acep:${dest.id}` });
	} catch { /* el vínculo ya quedó */ }
}

// Rechaza una solicitud pendiente (solo el destino): la borra.
export const rechazarSolicitud = async (duenoId: string, username: string): Promise<void> => {
	const dest = await destinoPorUsername(username);
	const r = await orm()
		.delete(vinculos)
		.where(and(eq(vinculos.origenId, dest.id), eq(vinculos.destinoId, duenoId), eq(vinculos.tipo, 'sigue'), eq(vinculos.estado, 'pendiente')))
		.returning({ id: vinculos.id });
	if (!r[0]) throw new HTTPException(404, { message: 'No encontrado' });
}

// Propósito: un solo lugar para directos; comparte tabla mensajes con posta
// (contexto_tipo directo, contexto_id = conversacion.id). Si falla, nada se guarda.
// Cadena: POST /mensajes/directos/:username → valida → guarda → notifica → lector lee.

// Par ordenado: el menor primero (respeta CHECK a_id < b_id).
const par = (a: string, b: string): [string, string] => {
	return a < b ? [a, b] : [b, a];
}

const idVivoPorUsername = async (username: string): Promise<{ id: string }> => {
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
export const puedeEscribir = async (origenId: string, destinoId: string): Promise<boolean> => {
	if (origenId === destinoId) return false;
	if (await bloqueadoEntre(origenId, destinoId)) return false;
	const { leerAjustes } = await import('../auth/settings.ts');
	const aj = await leerAjustes(destinoId);
	if (aj.mensajes_de === 'nadie') return false;
	if (aj.mensajes_de === 'seguidos') {
		const { vinculos } = await import('../../../schema.ts');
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

const conversacionDe = async (a: string, b: string): Promise<{ id: string } | null> => {
	const [x, y] = par(a, b);
	const f = await orm()
		.select({ id: conversaciones.id })
		.from(conversaciones)
		.where(and(eq(conversaciones.aId, x), eq(conversaciones.bId, y)))
		.limit(1);
	return f[0] ?? null;
}

const conversacionOCrear = async (a: string, b: string): Promise<{ id: string }> => {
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
const exigirPropia = async (convId: string, userId: string): Promise<{ otroId: string }> => {
	const f = await orm().select().from(conversaciones).where(eq(conversaciones.id, convId)).limit(1);
	const c = f[0];
	if (!c || (c.aId !== userId && c.bId !== userId))
		throw new HTTPException(404, { message: 'No encontrado' });
	return { otroId: c.aId === userId ? c.bId : c.aId };
}

const validarCuerpoLocal = (raw: string): string => {
	return validarCuerpo(raw);
}

export const enviarDirecto = async (origenId: string, username: string, cuerpoRaw: string) => {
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
		const { vinculos } = await import('../../../schema.ts');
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
		const { publicar } = await import('../../../api/modules/eventos/hub.ts');
		await publicar(dest.id, { tipo: 'mensaje', datos: { conversacion_id: conv.id, mensaje_id: msg.id, cuerpo: msg.cuerpo } });
		// "escribiendo…" lo manda el cliente por HTTP normal (queda en el canal como tipo aparte si se usa).
	} catch { /* el mensaje ya quedó */ }
	return { conversacion_id: conv.id, ...(msg as Record<string, unknown>) };
}

// Bandeja propia: última actividad primero, con último mensaje y no leídos.
// Cursor por fecha: `antes` (ISO) trae conversaciones con actividad anterior.
export const listaBandeja = async (userId: string, limit = 20, antes?: string | null) => {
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
export const listarChat = async (userId: string, convId: string, limit = 50, antes?: string | null) => {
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

export const marcarLeido = async (userId: string, convId: string): Promise<void> => {
	await exigirPropia(convId, userId);
	await orm()
		.insert(conversacionLecturas)
		.values({ conversacionId: convId, userId, leidoHasta: sql`now()` })
		.onConflictDoNothing();
	await orm()
		.update(conversacionLecturas)
		.set({ leidoHasta: sql`now()` })
		.where(and(eq(conversacionLecturas.conversacionId, convId), eq(conversacionLecturas.userId, userId)));
}

export const editarDirecto = async (userId: string, mensajeId: string, cuerpoRaw: string) => {
	const f = await orm().select().from(postaMensajes).where(eq(postaMensajes.id, mensajeId)).limit(1);
	const m = f[0];
	if (!m || m.contextoTipo !== 'directo' || m.deletedAt) throw new HTTPException(404, { message: 'No encontrado' });
	await exigirPropia(m.contextoId, userId);
	return editarConPlazo(mensajeId, userId, cuerpoRaw, { contexto: 'directo', ajeno: 404 });
}

export const borrarDirecto = async (userId: string, mensajeId: string): Promise<void> => {
	const f = await orm().select().from(postaMensajes).where(eq(postaMensajes.id, mensajeId)).limit(1);
	const m = f[0];
	if (!m || m.contextoTipo !== 'directo' || m.deletedAt) throw new HTTPException(404, { message: 'No encontrado' });
	await exigirPropia(m.contextoId, userId);
	return borrarPropio(mensajeId, userId, { contexto: 'directo', ajeno: 404 });
}

// Acepta la solicitud pendiente: solo quien la recibió (solicitadaPor != me).
// Limpia solicitadaPor; el remitente puede volver a escribir.
export const aceptarSolicitudConv = async (userId: string, convId: string): Promise<void> => {
	const { otroId } = await exigirPropia(convId, userId);
	void otroId;
	const fila = await orm().select().from(conversaciones).where(eq(conversaciones.id, convId)).limit(1);
	const sol = (fila[0] as unknown as { solicitadaPor?: string | null } | undefined)?.solicitadaPor ?? null;
	if (!sol) throw new HTTPException(404, { message: 'No encontrado' });
	if (sol === userId) throw new HTTPException(409, { message: 'No podés aceptar tu propia solicitud' });
	await orm().update(conversaciones).set({ solicitadaPor: null }).where(eq(conversaciones.id, convId));
}

// Rechaza la solicitud: la descarta y la oculta de la bandeja de quien rechaza.
export const rechazarSolicitudConv = async (userId: string, convId: string): Promise<void> => {
	const { otroId } = await exigirPropia(convId, userId);
	void otroId;
	const fila = await orm().select().from(conversaciones).where(eq(conversaciones.id, convId)).limit(1);
	const sol = (fila[0] as unknown as { solicitadaPor?: string | null } | undefined)?.solicitadaPor ?? null;
	if (!sol) throw new HTTPException(404, { message: 'No encontrado' });
	if (sol === userId) throw new HTTPException(409, { message: 'No podés rechazar tu propia solicitud' });
	await orm().update(conversaciones).set({ solicitadaPor: null }).where(eq(conversaciones.id, convId));
	await estadoConversacion(userId, convId, { oculta: true });
}

export const estadoConversacion = async (userId: string, convId: string, parche: { silenciada?: boolean; oculta?: boolean }): Promise<void> => {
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
