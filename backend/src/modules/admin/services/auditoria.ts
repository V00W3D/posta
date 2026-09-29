// TYPE: Functional
// ROLE: Helper único de auditoría administrativa (MOD-03).
// RESPONSIBILITY: Insertar un registro en auditoria; jamás edita ni borra.
// MAIN OPERATION: auditar() inserta actor/acción/objeto/detalle/ip y no tira si falla.

import { log } from '../../../config/logger.ts';
import { orm, type Db } from '../../../config/pgsql.ts';
import { auditoria } from '../../../schema.ts';

export interface ObjetoAuditado {
	tipo?: string | null;
	id?: string | null;
}

type T = Omit<Db, 'transaction'> | Db;
function db(externa?: T): T {
	return (externa ?? orm()) as T;
}

// Propósito: deja constancia inalterable de una acción admin. Si la
// inserción falla, lo lleva al log sin romper la acción principal.
export async function auditar(
	actorId: string | null,
	accion: string,
	objeto?: ObjetoAuditado,
	detalle?: Record<string, unknown> | null,
	ip?: string | null,
	externa?: T
): Promise<void> {
	try {
		await db(externa)
			.insert(auditoria)
			.values({
				actorId,
				accion,
				objetoTipo: objeto?.tipo ?? null,
				objetoId: objeto?.id ? String(objeto.id) : null,
				detalle: (detalle ?? null) as never,
				ip: ip ?? null
			} as never);
	} catch (e) {
		log.info(JSON.stringify({ evento: 'auditoría falló', accion, error: String(e) }));
	}
}

// Propósito: purga registros con más de 1 año (retención mínima MOD-03).
export async function limpiarAuditoria(externa?: T): Promise<number> {
	const d = db(externa);
	const { lt, sql } = await import('drizzle-orm');
	const filas = await d
		.delete(auditoria)
		.where(lt(auditoria.createdAt, sql`now() - interval '1 year'`))
		.returning({ id: auditoria.id });
	return filas.length;
}
