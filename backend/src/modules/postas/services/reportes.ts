// TYPE: Functional
// ROLE: Reportes de postas y moderación admin (Drizzle, sin HTTP).
// RESPONSIBILITY: Reportar idempotente por (posta, reportero) y moderar estados con allowlist.
// MAIN OPERATION: reportarPosta inserta si falta; listarReportes pagina; cambiarEstado valida allowlist.

import { and, desc, eq, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../../config/pgsql.ts';
import { postaReportes, postas, users } from '../../../schema.ts';

import { ESTADO_REPORTE, type EstadoReporte } from 'posta-shared';

export const ESTADOS_REPORTE = ESTADO_REPORTE;

export type { EstadoReporte };

export function esEstadoReporte(e: unknown): e is EstadoReporte {
	return typeof e === 'string' && (ESTADOS_REPORTE as readonly string[]).includes(e);
}

// Motivo texto libre 1–200 recortado; vacío o largo es 400.
export function validarMotivo(raw: unknown): string {
	const t = typeof raw === 'string' ? raw.trim() : '';
	if (!t || t.length > 200)
		throw new HTTPException(400, {
			message: 'Datos inválidos: motivo mide 1 a 200 caracteres'
		});
	return t;
}

// Reporta idempotente: si ya reportó devuelve false (200), si no true (201).
export async function reportarPosta(
	reporterId: string,
	postaId: string,
	motivo: string
): Promise<boolean> {
	const existe = await orm()
		.select({ id: postaReportes.id })
		.from(postaReportes)
		.where(and(eq(postaReportes.postaId, postaId), eq(postaReportes.reporterId, reporterId)))
		.limit(1);
	if (existe[0]) return false;
	await orm()
		.insert(postaReportes)
		.values({ postaId, reporterId, motivo })
		.onConflictDoNothing();
	return true;
}

// Lista paginada con posta y reportero (limit default 20 máx 100, offset default 0).
export async function listarReportes(
	limitRaw: string | undefined,
	offsetRaw: string | undefined
): Promise<{ filas: Record<string, unknown>[]; total: string }> {
	const limit = Number(limitRaw ?? 20);
	const offset = Number(offsetRaw ?? 0);
	if (!Number.isInteger(limit) || limit < 1 || limit > 100)
		throw new HTTPException(400, { message: 'Datos inválidos: ' + 'limit: limit va de 1 a 100' });
	if (!Number.isInteger(offset) || offset < 0)
		throw new HTTPException(400, { message: 'Datos inválidos: ' + 'offset: offset no es negativo' });
	const filas = await orm()
		.select({
			id: postaReportes.id,
			posta_id: postaReportes.postaId,
			posta_titulo: postas.titulo,
			reporter_id: postaReportes.reporterId,
			reporter_username: users.username,
			motivo: postaReportes.motivo,
			estado: postaReportes.estado,
			created_at: postaReportes.createdAt
		})
		.from(postaReportes)
		.innerJoin(postas, eq(postas.id, postaReportes.postaId))
		.innerJoin(users, eq(users.id, postaReportes.reporterId))
		.orderBy(desc(postaReportes.createdAt))
		.limit(limit)
		.offset(offset);
	const conteo = await orm().select({ total: sql<string>`COUNT(*)`.as('total') }).from(postaReportes);
	return { filas: filas as Record<string, unknown>[], total: String(conteo[0]?.total ?? '0') };
}

// Cambia el estado con allowlist; estado fuera de lista es 400, id ausente es 404.
export async function cambiarEstadoReporte(
	id: string,
	estadoRaw: string
): Promise<Record<string, unknown>> {
	const estado = String(estadoRaw ?? '').trim();
	if (!esEstadoReporte(estado))
		throw new HTTPException(400, {
			message: `Datos inválidos: estado vale ${ESTADOS_REPORTE.join(', ')}`
		});
	const devueltas = await orm()
		.update(postaReportes)
		.set({ estado })
		.where(eq(postaReportes.id, id))
		.returning({ id: postaReportes.id });
	if (devueltas.length === 0) throw new HTTPException(404, { message: 'No encontrado' });
	const filas = await orm()
		.select({
			id: postaReportes.id,
			posta_id: postaReportes.postaId,
			reporter_id: postaReportes.reporterId,
			motivo: postaReportes.motivo,
			estado: postaReportes.estado,
			created_at: postaReportes.createdAt
		})
		.from(postaReportes)
		.where(eq(postaReportes.id, id))
		.limit(1);
	return filas[0] as Record<string, unknown>;
}
