// TYPE: Functional
// ROLE: Contadores y listas de la red sigue/seguidos.
// RESPONSIBILITY: Contadores y listas de la red sigue/seguidos.
// MAIN OPERATION: countNetwork, listNetwork

import { and, count, eq, or, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { orm } from "../../../db.ts";
import { users } from '../../../schema/auth.ts';
import { links } from '../../../schema/social.ts';
import { blockedBetween, blockedWith } from './blocks.ts';

// SOC-03: listas y contadores. Propósito: exponer la red sigue/seguidos con
// una sola consulta agrupada para contar y paginado para listar. Si falla la
// privacidad, responde 404 sin oráculo. Sin PRIV-02 todo vínculo es aceptado.
// Entrada: username objetivo + visor opcional + limit/offset. Salida: perfiles
// públicos de cada renglón (reusa perfilPublicoDe) o conteos {seguidores, seguidos}.
const objetivoVivo = async (username: string): Promise<{ id: string; username: string; visibilidad: string }> => {
	const rows = await orm()
		.select({ id: users.id, username: users.username, visibilidad: users.visibility })
		.from(users)
		.where(sql`lower(${users.username}) = lower(${username}) AND ${users.deleted} = false`)
		.limit(1);
	if (!rows[0]) throw new HTTPException(404, { message: 'No encontrado' });
	return { id: rows[0].id, username: rows[0].username, visibilidad: rows[0].visibilidad ?? 'publico' };
}

// La red privada solo la ve quien la sigue (PRIV-01): dueño siempre, perfil
// privado nadie más, seguidores solo seguidores. Bloqueo en cualquier sentido → 404.
const redVisiblePara = async (viewerId: string | null, objetivo: { id: string; visibilidad: string }): Promise<void> => {
	if (viewerId && viewerId !== objetivo.id) {
		if (await blockedBetween(viewerId, objetivo.id)) throw new HTTPException(404, { message: 'No encontrado' });
	}
	if (viewerId === objetivo.id) return;
	const { profileVisibleTo } = await import('../../visibility.ts');
	if (!(await profileVisibleTo(viewerId, { id: objetivo.id, visibilidad: objetivo.visibilidad })))
		throw new HTTPException(404, { message: 'No encontrado' });
}

/**
 * Cuenta seguidores y seguidos visibles para el visor (excluye bloqueados y respeta privacidad).
 * @param username Objetivo.
 * @param viewerId Visor o null.
 * @returns Conteos {seguidores, seguidos}.
 * @throws HTTPException 404 si no visible.
 */
/** Símbolo exportado `countNetwork`. */
export const countNetwork = async (username: string, viewerId: string | null = null): Promise<{ seguidores: number; seguidos: number }> => {
	const obj = await objetivoVivo(username);
	await redVisiblePara(viewerId, obj);
	const excluidos = viewerId ? await blockedWith(viewerId) : new Set<string>();
	const excl = [...excluidos];
	// Un solo round-trip: dos conteos agrupados sobre sigue/aceptado con el otro
	// extremo vivo (deleted=false) y fuera de bloqueados del visor.
	const base = [eq(links.type, 'sigue'), eq(links.status, 'aceptado'), eq(users.deleted, false)] as const;
	const condSeguidores = excl.length > 0
		? and(...base, eq(links.destinationId, obj.id), eq(users.id, links.originId), sql`${users.id} NOT IN (${sql.join(excl.map((e) => sql`${e}`), sql`, `)})`)
		: and(...base, eq(links.destinationId, obj.id), eq(users.id, links.originId));
	const condSeguidos = excl.length > 0
		? and(...base, eq(links.originId, obj.id), eq(users.id, links.destinationId), sql`${users.id} NOT IN (${sql.join(excl.map((e) => sql`${e}`), sql`, `)})`)
		: and(...base, eq(links.originId, obj.id), eq(users.id, links.destinationId));
	const rows = await orm()
		.select({ seguidores: sql<number>`count(*) filter (where ${links.destinationId} = ${obj.id})`, seguidos: sql<number>`count(*) filter (where ${links.originId} = ${obj.id})` })
		.from(links)
		.innerJoin(users, sql`${users.id} = case when ${links.destinationId} = ${obj.id} then ${links.originId} else ${links.destinationId} end`)
		.where(or(condSeguidores, condSeguidos))
		.limit(1);
	const f = rows[0];
	return { seguidores: Number(f?.seguidores ?? 0), seguidos: Number(f?.seguidos ?? 0) };
}

/**
 * Lista un lado de la red (seguidores|seguidos) con paginado y filtros de privacidad/bloqueo.
 * @param username Objetivo.
 * @param lado Qué lado listar.
 * @param viewerId Visor o null.
 * @param limit Cuántos traer.
 * @param offset Desde dónde.
 * @returns Perfiles públicos de cada renglón.
 * @throws HTTPException 404 si no visible.
 */
/** Símbolo exportado `listNetwork`. */
export const listNetwork = async (
	username: string,
	lado: 'seguidores' | 'seguidos',
	viewerId: string | null,
	limit: number,
	offset: number
): Promise<Array<{ username: string; foto_url: string | null; bio: string | null; tipo_cuenta: string }>> => {
	const obj = await objetivoVivo(username);
	await redVisiblePara(viewerId, obj);
	const excluidos = viewerId ? await blockedWith(viewerId) : new Set<string>();
	const excl = [...excluidos];
	const col = lado === 'seguidores' ? links.originId : links.destinationId;
	const fija = lado === 'seguidores' ? links.destinationId : links.originId;
	// Filtro en SQL (bajas + bloqueados) antes de paginar: total y página coherentes, orden estable.
	const conds = [eq(links.type, 'sigue'), eq(links.status, 'aceptado'), eq(fija, obj.id), eq(users.id, col), eq(users.deleted, false)];
	if (excl.length > 0) conds.push(sql`${users.id} NOT IN (${sql.join(excl.map((e) => sql`${e}`), sql`, `)})`);
	const rows = await orm()
		.select({ username: users.username, photoUrl: users.photoUrl, bio: users.bio, accountType: users.accountType })
		.from(links)
		.innerJoin(users, eq(users.id, col))
		.where(and(...conds))
		.orderBy(users.username)
		.limit(limit)
		.offset(offset);
	const out = rows.map((f) => ({ username: f.username, foto_url: f.photoUrl, bio: f.bio, tipo_cuenta: f.accountType }));
	return out;
}
