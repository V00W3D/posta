// TYPE: Functional
// ROLE: Auditoría de acciones admin.
// RESPONSIBILITY: Registrar y purgar el log de auditoría.
// MAIN OPERATION: audit, cleanAudit.

import { lt, sql } from 'drizzle-orm';
import { log } from '../../../api/telemetry.ts';
import { orm } from '../../../db.ts';
import type { Db } from '../../../db.ts';
import { auditLog } from '../../../schema/system.ts';

/** Objeto afectado por una acción auditada (tipo e id). */
export type AuditedObject = {
	tipo?: string | null;
	id?: string | null;
}

type T = Omit<Db, 'transaction'> | Db;
const db = (external?: T): T => {
	return (external ?? orm()) as T;
}

// Propósito: deja constancia inalterable de una acción admin. Si la
// inserción falla, lo lleva al log sin romper la acción principal.
/**
 * Deja constancia inalterable de una acción admin; si falla, lo lleva al log sin romper la acción.
 * @param actorId - Admin que actúa (o `null`).
 * @param action - Nombre de la acción.
 * @param object - Objeto afectado (tipo e id).
 * @param details - Detalle extra a guardar.
 * @param ip - IP del actor.
 * @param external - Conexión externa para usar dentro de una transacción.
 */
/** Símbolo exportado `audit`. */
export const audit = async (
	actorId: string | null,
	action: string,
	object?: AuditedObject,
	details?: Record<string, unknown> | null,
	ip?: string | null,
	external?: T
): Promise<void> => {
	try {
		await db(external)
			.insert(auditLog)
			.values({
				actorId,
				action: action,
				objectType: object?.tipo ?? null,
				objectId: object?.id ? String(object.id) : null,
				detail: (details ?? null) as never,
				ip: ip ?? null
			} as never);
	} catch (e) {
		log.info(JSON.stringify({ evento: 'auditoría falló', accion: action, error: String(e) }));
	}
}

// Propósito: purga registros con más de 1 año (retención mínima MOD-03).
/**
 * Purga los registros de auditoría con más de un año (retención mínima).
 * @param external - Conexión externa opcional.
 * @returns Cantidad de registros purgados.
 */
/** Símbolo exportado `cleanAudit`. */
export const cleanAudit = async (external?: T): Promise<number> => {
	const d = db(external);
	const rows = await d
		.delete(auditLog)
		.where(lt(auditLog.createdAt, sql`now() - interval '1 year'`))
		.returning({ id: auditLog.id });
	return rows.length;
}
