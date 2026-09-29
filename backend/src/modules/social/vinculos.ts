// TYPE: Functional
// ROLE: Vínculos seguir/cercano entre usuarios (tabla única vinculos).
// RESPONSIBILITY: Vincular/desvincular idempotentes y estado del vínculo.
// MAIN OPERATION: vincular inserta sigue/cercano; desvincular borra; estadoDe resume sigue/pendiente/ninguno+cercano.

import { and, eq, or, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../config/pgsql.ts';
import { users, vinculos } from '../../schema.ts';

// Propósito: seguir y marcar cercano con las mismas reglas; cercano exige
// seguir previo y no notifica. Si falla, el vínculo no existe.
// PRIV-02 NO existe: todas las cuentas son públicas → sigue siempre aceptado.
// TODO(PRIV-02): cuenta privada → estado pendiente + aceptar/rechazar.
// SOC-06 NO existe: sin notificaciones (comentario, no inserto).
// SOC-02: predicado único bloqueadoEntre + bloquear/silenciar (sin notificar).

async function destinoPorUsername(username: string): Promise<{ id: string; deleted: boolean }> {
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

export async function vincular(origenId: string, username: string, tipo: 'sigue' | 'cercano'): Promise<{ estado: string; cercano: boolean }> {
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
	const { leerAjustes } = await import('../privacidad/ajustes.ts');
	const aj = await leerAjustes(dest.id);
	if (aj.cuenta_privada) {
		await orm()
			.insert(vinculos)
			.values({ origenId, destinoId: dest.id, tipo: 'sigue', estado: 'pendiente' })
			.onConflictDoUpdate({ target: [vinculos.origenId, vinculos.destinoId, vinculos.tipo], set: { estado: 'pendiente' } });
		try {
			const { notificar } = await import('./notificaciones.ts');
			await notificar({ destinatario: dest.id, tipo: 'solicitud_seguimiento', actor: origenId, agrupaClave: `sol:${dest.id}:${origenId}` });
		} catch { /* el vínculo ya quedó */ }
		return { estado: 'pendiente', cercano: false };
	}
	return { estado: 'sigue', cercano: await esCercano(origenId, dest.id) };
}

export async function desvincular(origenId: string, username: string, tipo: 'sigue' | 'cercano'): Promise<void> {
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

async function esCercano(origenId: string, destinoId: string): Promise<boolean> {
	const filas = await orm()
		.select({ id: vinculos.id })
		.from(vinculos)
		.where(and(eq(vinculos.origenId, origenId), eq(vinculos.destinoId, destinoId), eq(vinculos.tipo, 'cercano')))
		.limit(1);
	return Boolean(filas[0]);
}

// Estado visible: sigue|pendiente|ninguno + flag cercano. Sin sesión o con
// cuenta borrada → ninguno (baja oculta vínculos, sin borrar hasta la purga).
export async function estadoDe(origenId: string | null, username: string): Promise<{ estado: string; cercano: boolean }> {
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
export function puedeSeguir(origenId: string, destinoId: string): boolean {
	return origenId !== destinoId && Boolean(destinoId);
}

// Predicado único de bloqueo (SOC-02): true si hay vínculo bloqueo en
// cualquier sentido entre a y b. Lo usan perfil/postas/adherir/mensajes/
// invitar/seguir/buscar/mapa; nadie reescribe la comparación.
export async function bloqueadoEntre(a: string, b: string): Promise<boolean> {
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
export async function silenciadosDe(userId: string): Promise<Set<string>> {
	const filas = await orm()
		.select({ destinoId: vinculos.destinoId })
		.from(vinculos)
		.where(and(eq(vinculos.origenId, userId), eq(vinculos.tipo, 'silencio')));
	return new Set(filas.map((f) => f.destinoId));
}

export async function silenciadosUsernames(userId: string): Promise<Array<{ username: string }>> {
	const filas = await orm()
		.select({ username: users.username })
		.from(vinculos)
		.innerJoin(users, eq(users.id, vinculos.destinoId))
		.where(and(eq(vinculos.origenId, userId), eq(vinculos.tipo, 'silencio')));
	return filas;
}

// Ids bloqueados por el visor (para listas propias y filtrado).
export async function bloqueadosDe(userId: string): Promise<Array<{ username: string }>> {
	const filas = await orm()
		.select({ username: users.username })
		.from(vinculos)
		.innerJoin(users, eq(users.id, vinculos.destinoId))
		.where(and(eq(vinculos.origenId, userId), eq(vinculos.tipo, 'bloqueo')));
	return filas;
}

// Autores bloqueados en cualquier sentido (para excluir sus postas del visor).
export async function bloqueadosCon(userId: string): Promise<Set<string>> {
	const filas = await orm()
		.select({ origenId: vinculos.origenId, destinoId: vinculos.destinoId })
		.from(vinculos)
		.where(and(eq(vinculos.tipo, 'bloqueo'), or(eq(vinculos.origenId, userId), eq(vinculos.destinoId, userId))))
		.limit(5000);
	const out = new Set<string>();
	for (const r of filas) out.add(r.origenId === userId ? r.destinoId : r.origenId);
	return out;
}

async function idPorUsernameVivo(username: string): Promise<string> {
	const dest = await destinoPorUsername(username);
	return dest.id;
}

// Bloquear: borra sigue+cercano en ambos sentidos e inserta bloqueo. Idempotente, sin notificar.
export async function bloquear(origenId: string, username: string): Promise<void> {
	const destId = await idPorUsernameVivo(username);
	if (destId === origenId) throw new HTTPException(400, { message: 'Datos inválidos: no podés bloquearte a vos mismo' });
	await orm().delete(vinculos).where(
		and(or(and(eq(vinculos.origenId, origenId), eq(vinculos.destinoId, destId)), and(eq(vinculos.origenId, destId), eq(vinculos.destinoId, origenId))), or(eq(vinculos.tipo, 'sigue'), eq(vinculos.tipo, 'cercano')))
	);
	await orm().insert(vinculos).values({ origenId, destinoId: destId, tipo: 'bloqueo', estado: 'aceptado' }).onConflictDoNothing();
}

export async function desbloquear(origenId: string, username: string): Promise<void> {
	const filas = await orm().select({ id: users.id }).from(users).where(sql`lower(${users.username}) = lower(${username})`).limit(1);
	if (!filas[0]) throw new HTTPException(404, { message: 'No encontrado' });
	await orm().delete(vinculos).where(and(eq(vinculos.origenId, origenId), eq(vinculos.destinoId, filas[0].id), eq(vinculos.tipo, 'bloqueo')));
}

export async function silenciar(origenId: string, username: string): Promise<void> {
	const destId = await idPorUsernameVivo(username);
	if (destId === origenId) throw new HTTPException(400, { message: 'Datos inválidos: no podés silenciarte a vos mismo' });
	await orm().insert(vinculos).values({ origenId, destinoId: destId, tipo: 'silencio', estado: 'aceptado' }).onConflictDoNothing();
}

export async function desilenciar(origenId: string, username: string): Promise<void> {
	const filas = await orm().select({ id: users.id }).from(users).where(sql`lower(${users.username}) = lower(${username})`).limit(1);
	if (!filas[0]) throw new HTTPException(404, { message: 'No encontrado' });
	await orm().delete(vinculos).where(and(eq(vinculos.origenId, origenId), eq(vinculos.destinoId, filas[0].id), eq(vinculos.tipo, 'silencio')));
}

// SOC-03: listas y contadores. Propósito: exponer la red sigue/seguidos con
// una sola consulta agrupada para contar y paginado para listar. Si falla la
// privacidad, responde 404 sin oráculo. Sin PRIV-02 todo vínculo es aceptado.
// Entrada: username objetivo + visor opcional + limit/offset. Salida: perfiles
// públicos de cada renglón (reusa perfilPublicoDe) o conteos {seguidores, seguidos}.
async function objetivoVivo(username: string): Promise<{ id: string; username: string; visibilidad: string }> {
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
async function redVisiblePara(visorId: string | null, objetivo: { id: string; visibilidad: string }): Promise<void> {
	if (visorId && visorId !== objetivo.id) {
		if (await bloqueadoEntre(visorId, objetivo.id)) throw new HTTPException(404, { message: 'No encontrado' });
	}
	if (visorId === objetivo.id) return;
	const { perfilVisiblePara } = await import('../privacidad/visibilidad.ts');
	if (!(await perfilVisiblePara(visorId, { id: objetivo.id, visibilidad: objetivo.visibilidad })))
		throw new HTTPException(404, { message: 'No encontrado' });
}

export async function contarRed(username: string, visorId: string | null = null): Promise<{ seguidores: number; seguidos: number }> {
	const obj = await objetivoVivo(username);
	await redVisiblePara(visorId, obj);
	const excluidos = visorId ? await bloqueadosCon(visorId) : new Set<string>();
	// Una sola consulta trae pares (origen, destino) del vínculo sigue/aceptado;
	// la agrupación en seguidores/seguidos es un conteo sobre esos pares, sin traer filas de usuarios.
	const pares = await orm()
		.select({ origenId: vinculos.origenId, destinoId: vinculos.destinoId })
		.from(vinculos)
		.where(and(eq(vinculos.tipo, 'sigue'), eq(vinculos.estado, 'aceptado'), or(eq(vinculos.destinoId, obj.id), eq(vinculos.origenId, obj.id))))
		.limit(5000);
	const out = { seguidores: 0, seguidos: 0 };
	for (const p of pares) {
		const otro = p.destinoId === obj.id ? p.origenId : p.destinoId;
		if (excluidos.has(otro)) continue;
		if (p.destinoId === obj.id) out.seguidores += 1;
		else out.seguidos += 1;
	}
	return out;
}

export async function listarRed(
	username: string,
	lado: 'seguidores' | 'seguidos',
	visorId: string | null,
	limit: number,
	offset: number
): Promise<Array<{ username: string; foto_url: string | null; bio: string | null; tipo_cuenta: string }>> {
	const obj = await objetivoVivo(username);
	await redVisiblePara(visorId, obj);
	const excluidos = visorId ? await bloqueadosCon(visorId) : new Set<string>();
	const col = lado === 'seguidores' ? vinculos.origenId : vinculos.destinoId;
	const fija = lado === 'seguidores' ? vinculos.destinoId : vinculos.origenId;
	const filas = await orm()
		.select({ username: users.username })
		.from(vinculos)
		.innerJoin(users, eq(users.id, col))
		.where(and(eq(vinculos.tipo, 'sigue'), eq(vinculos.estado, 'aceptado'), eq(fija, obj.id), eq(users.deleted, false)))
		.limit(limit)
		.offset(offset);
	const { perfilPublicoDe } = await import('../world/service.ts');
	const out = [];
	for (const f of filas) {
		if (excluidos.size > 0) {
			const idR = await orm().select({ id: users.id }).from(users).where(sql`lower(${users.username}) = lower(${f.username})`).limit(1);
			if (idR[0] && excluidos.has(idR[0].id)) continue;
		}
		try {
			const p = await perfilPublicoDe(f.username, visorId);
			out.push({ username: p.username, foto_url: p.foto_url, bio: p.bio, tipo_cuenta: p.tipo_cuenta });
		} catch {
			continue;
		}
	}
	return out;
}

// Solicitudes recibidas pendientes (cuenta privada: quien pide seguir espera aprobación).
export async function solicitudesRecibidas(userId: string): Promise<Array<{ username: string }>> {
	const filas = await orm()
		.select({ username: users.username })
		.from(vinculos)
		.innerJoin(users, eq(users.id, vinculos.origenId))
		.where(and(eq(vinculos.destinoId, userId), eq(vinculos.tipo, 'sigue'), eq(vinculos.estado, 'pendiente'), eq(users.deleted, false)));
	return filas;
}

// Acepta una solicitud pendiente (solo el destino): pendiente → aceptado + avisa.
export async function aceptarSolicitud(duenoId: string, username: string): Promise<void> {
	const dest = await destinoPorUsername(username);
	const r = await orm()
		.update(vinculos)
		.set({ estado: 'aceptado' })
		.where(and(eq(vinculos.origenId, dest.id), eq(vinculos.destinoId, duenoId), eq(vinculos.tipo, 'sigue'), eq(vinculos.estado, 'pendiente')))
		.returning({ id: vinculos.id });
	if (!r[0]) throw new HTTPException(404, { message: 'No encontrado' });
	try {
		const { notificar } = await import('./notificaciones.ts');
		await notificar({ destinatario: dest.id, tipo: 'solicitud_aceptada', actor: duenoId, agrupaClave: `acep:${dest.id}` });
	} catch { /* el vínculo ya quedó */ }
}

// Rechaza una solicitud pendiente (solo el destino): la borra.
export async function rechazarSolicitud(duenoId: string, username: string): Promise<void> {
	const dest = await destinoPorUsername(username);
	const r = await orm()
		.delete(vinculos)
		.where(and(eq(vinculos.origenId, dest.id), eq(vinculos.destinoId, duenoId), eq(vinculos.tipo, 'sigue'), eq(vinculos.estado, 'pendiente')))
		.returning({ id: vinculos.id });
	if (!r[0]) throw new HTTPException(404, { message: 'No encontrado' });
}
