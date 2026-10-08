// TYPE: Functional
// ROLE: Solicitudes de seguimiento pendientes.
// RESPONSIBILITY: Solicitudes de seguimiento pendientes.
// MAIN OPERATION: fetchReceivedRequests, acceptFollowRequest, rejectFollowRequest

import { and, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { orm } from "../../../db.ts";
import { users } from '../../../schema/auth.ts';
import { links } from '../../../schema/social.ts';
import { notify, groupKey } from './notifications-svc.ts';
import { resolveUser } from './resolve.ts';

// Solicitudes recibidas pendientes (cuenta privada: quien pide seguir espera aprobación).
/**
 * Solicitudes de seguimiento pendientes recibidas por el usuario.
 * @param userId Destino de las solicitudes.
 * @returns Filas con username de quien pide.
 */
/** Símbolo exportado `fetchReceivedRequests`. */
export const fetchReceivedRequests = async (userId: string): Promise<Array<{ username: string }>> => {
	const rows = await orm()
		.select({ username: users.username })
		.from(links)
		.innerJoin(users, eq(users.id, links.originId))
		.where(and(eq(links.destinationId, userId), eq(links.type, 'sigue'), eq(links.status, 'pendiente'), eq(users.deleted, false)));
	return rows;
}

// Acepta una solicitud pendiente (solo el destino): pendiente → aceptado + avisa.
/**
 * Acepta una solicitud de seguimiento pendiente y avisa al solicitante.
 * @param ownerId Dueño que acepta.
 * @param username Solicitante por nombre.
 * @throws HTTPException 404 si no hay pendiente.
 */
/** Símbolo exportado `acceptFollowRequest`. */
export const acceptFollowRequest = async (ownerId: string, username: string): Promise<void> => {
	const target = await resolveUser(username);
	const r = await orm()
		.update(links)
		.set({ status: 'aceptado' })
		.where(and(eq(links.originId, target.id), eq(links.destinationId, ownerId), eq(links.type, 'sigue'), eq(links.status, 'pendiente')))
		.returning({ id: links.id });
	if (!r[0]) throw new HTTPException(404, { message: 'No encontrado' });
	try {
		await notify({ destinatario: target.id, type: 'solicitud_aceptada', actor: ownerId, agrupaKey: groupKey('acep', target.id) });
	} catch { /* el vínculo ya quedó */ }
}

// Rechaza una solicitud pendiente (solo el destino): la borra.
/**
 * Rechaza una solicitud de seguimiento pendiente (la borra).
 * @param ownerId Dueño que rechaza.
 * @param username Solicitante por nombre.
 * @throws HTTPException 404 si no hay pendiente.
 */
/** Símbolo exportado `rejectFollowRequest`. */
export const rejectFollowRequest = async (ownerId: string, username: string): Promise<void> => {
	const target = await resolveUser(username);
	const r = await orm()
		.delete(links)
		.where(and(eq(links.originId, target.id), eq(links.destinationId, ownerId), eq(links.type, 'sigue'), eq(links.status, 'pendiente')))
		.returning({ id: links.id });
	if (!r[0]) throw new HTTPException(404, { message: 'No encontrado' });
}
