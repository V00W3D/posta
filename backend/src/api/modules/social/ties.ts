// TYPE: Functional
// ROLE: Seguir y cercano con reglas SOC-02.
// RESPONSIBILITY: Seguir y cercano con reglas SOC-02.
// MAIN OPERATION: vincular, desvincular

import { and, eq, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { orm } from "../../../db.ts";
import { users } from '../../../schema/auth.ts';
import { links } from '../../../schema/social.ts';
import { notify } from './notifications-svc.ts';
import { blockedBetween } from './blocks.ts';
import { resolveUser } from './resolve.ts';

// Propósito: seguir y marcar cercano con las mismas reglas; cercano exige
// seguir previo y no notifica. Si falla, el vínculo no existe.
// SOC-02: cuenta privada (ajustes.cuenta_privada) → estado pendiente +
// aceptar/rechazar + aviso solicitud_seguimiento; pública → sigue + aviso
// seguidor_nuevo. Predicado único blockedBetween + block/mute (sin notify).


/**
 * Crea el vínculo sigue/cercano (cuenta privada → pendiente + aviso; cercana exige seguir previo).
 * @param originId Quien sigue.
 * @param username Destino por nombre.
 * @param type Tipo de vínculo.
 * @returns Estado (sigue|pendiente) y flag cercano.
 * @throws HTTPException 400 si es uno mismo o falta seguir previo; 404 si hay bloqueo o no existe.
 */
/** Símbolo exportado `vincular`. */
export const vincular = async (originId: string, username: string, type: 'sigue' | 'cercano'): Promise<{ estado: string; cercano: boolean }> => {
	const target = await resolveUser(username);
	if (target.id === originId) throw new HTTPException(400, { message: 'Datos inválidos: no podés seguirte a vos mismo' });
	if (await blockedBetween(originId, target.id)) throw new HTTPException(404, { message: 'No encontrado' });
	if (type === 'cercano') {
		const previo = await orm()
			.select({ id: links.id })
			.from(links)
			.where(and(eq(links.originId, originId), eq(links.destinationId, target.id), eq(links.type, 'sigue')))
			.limit(1);
		if (!previo[0]) throw new HTTPException(400, { message: 'Datos inválidos: seguí a la cuenta antes de marcarla como cercana' });
		await orm().insert(links).values({ originId: originId, destinationId: target.id, type, status: 'aceptado' }).onConflictDoNothing();
		return { estado: 'sigue', cercano: true };
	}
	await orm().insert(links).values({ originId: originId, destinationId: target.id, type: 'sigue', status: 'aceptado' }).onConflictDoNothing();
	const { fetchSettings } = await import('../auth/settings.ts');
	const aj = await fetchSettings(target.id);
	if (aj.cuenta_privada) {
		await orm()
			.insert(links)
			.values({ originId: originId, destinationId: target.id, type: 'sigue', status: 'pendiente' })
			.onConflictDoUpdate({ target: [links.originId, links.destinationId, links.type], set: { status: 'pendiente' } });
		try {
			await notify({ destinatario: target.id, type: 'solicitud_seguimiento', actor: originId, agrupaKey: `sol:${target.id}:${originId}` });
		} catch { /* el vínculo ya quedó */ }
		return { estado: 'pendiente', cercano: false };
	}
	return { estado: 'sigue', cercano: await isClose(originId, target.id) };
}

/**
 * Borra el vínculo sigue/cercano (dejar de seguir también cae el cercano).
 * @param originId Quien se desvincula.
 * @param username Destino por nombre.
 * @param type Qué vínculo borrar.
 * @throws HTTPException 404 si el destino no existe.
 */
/** Símbolo exportado `desvincular`. */
export const desvincular = async (originId: string, username: string, type: 'sigue' | 'cercano'): Promise<void> => {
	const rows = await orm()
		.select({ id: users.id })
		.from(users)
		.where(sql`lower(${users.username}) = lower(${username})`)
		.limit(1);
	if (!rows[0]) throw new HTTPException(404, { message: 'No encontrado' });
	if (type === 'sigue') {
		await orm().delete(links).where(and(eq(links.originId, originId), eq(links.destinationId, rows[0].id), eq(links.type, 'sigue')));
		// Al dejar de seguir se cae el cercano (lista de confianza solo sobre seguidos).
		await orm().delete(links).where(and(eq(links.originId, originId), eq(links.destinationId, rows[0].id), eq(links.type, 'cercano')));
		return;
	}
	await orm().delete(links).where(and(eq(links.originId, originId), eq(links.destinationId, rows[0].id), eq(links.type, 'cercano')));
}

const isClose = async (originId: string, destinationId: string): Promise<boolean> => {
	const rows = await orm()
		.select({ id: links.id })
		.from(links)
		.where(and(eq(links.originId, originId), eq(links.destinationId, destinationId), eq(links.type, 'cercano')))
		.limit(1);
	return Boolean(rows[0]);
}

// Estado visible: sigue|pendiente|ninguno + flag cercano. Sin sesión o con
// cuenta borrada → ninguno (baja oculta vínculos, sin borrar hasta la purga).
/**
 * Estado visible del vínculo (sigue|pendiente|ninguno + cercano); sin sesión → ninguno.
 * @param originId Visor o null.
 * @param username Perfil objetivo.
 * @returns Estado y flag cercano.
 * @throws HTTPException 404 si el objetivo no existe o está dado de baja.
 */
