// TYPE: Functional
// ROLE: Reportes únicos y moderación admin (Drizzle, sin HTTP).
// RESPONSIBILITY: Reportar idempotente en la tabla única reportes y moderar estados con allowlist.
// MAIN OPERATION: reportar inserta si falta (con motivo enum y anti-autorreporte); reportarPosta hereda el viejo; listarReportes pagina; cambiarEstado valida allowlist.

import { and, desc, eq, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../../config/pgsql.ts';
import { grupos, postaMensajes, postaReportes, postas, reportes, users } from '../../../schema.ts';

import { ESTADO_REPORTE, MOTIVO_REPORTE, OBJETO_REPORTE, REPORTE_LIMITS, type EstadoReporte, type MotivoReporte, type ObjetoReporte } from 'posta-shared';

export const ESTADOS_REPORTE = ESTADO_REPORTE;
export const MOTIVOS_REPORTE = MOTIVO_REPORTE;
export const OBJETOS_REPORTE = OBJETO_REPORTE;

export type { EstadoReporte, MotivoReporte, ObjetoReporte };

export function esEstadoReporte(e: unknown): e is EstadoReporte {
	return typeof e === 'string' && (ESTADOS_REPORTE as readonly string[]).includes(e);
}

export function esMotivoReporte(e: unknown): e is MotivoReporte {
	return typeof e === 'string' && (MOTIVOS_REPORTE as readonly string[]).includes(e);
}

export function esObjetoReporte(e: unknown): e is ObjetoReporte {
	return typeof e === 'string' && (OBJETOS_REPORTE as readonly string[]).includes(e);
}

// Motivo de la lista cerrada; fuera de lista es 400 con campo.
export function validarMotivoNuevo(raw: unknown): MotivoReporte {
	const t = typeof raw === 'string' ? raw.trim() : '';
	if (!esMotivoReporte(t))
		throw new HTTPException(400, {
			message: `Datos inválidos: motivo vale ${MOTIVOS_REPORTE.join(', ')}`
		});
	return t;
}

// Detalle opcional de hasta 200 caracteres; más largo es 400 con campo.
export function validarDetalle(raw: unknown): string | null {
	if (raw === undefined || raw === null || raw === '') return null;
	const t = typeof raw === 'string' ? raw.trim() : '';
	if (!t) return null;
	if (t.length > REPORTE_LIMITS.detalle.max)
		throw new HTTPException(400, {
			message: 'Datos inválidos: detalle mide hasta 200 caracteres'
		});
	return t;
}

// Dueño de cada objeto para el anti-autorreporte: posta su autor (no
// borrada), perfil el propio usuario (no dado de baja), grupo su creador
// (no borrado), mensaje su autor (no borrado). Ausente o borrado es null (404 sin oráculo).
async function duenoDe(objetoTipo: ObjetoReporte, objetoId: string): Promise<string | null> {
	if (objetoTipo === 'posta') {
		const f = await orm().select({ a: postas.authorId }).from(postas).where(and(eq(postas.id, objetoId), eq(postas.deleted, false))).limit(1);
		return f[0]?.a ?? null;
	}
	if (objetoTipo === 'perfil') {
		const f = await orm().select({ a: users.id }).from(users).where(and(eq(users.id, objetoId), eq(users.deleted, false))).limit(1);
		return f[0]?.a ?? null;
	}
	if (objetoTipo === 'grupo') {
		const f = await orm().select({ a: grupos.creadoPor }).from(grupos).where(and(eq(grupos.id, objetoId), eq(grupos.deleted, false))).limit(1);
		return f[0]?.a ?? null;
	}
	const f = await orm().select({ a: postaMensajes.authorId }).from(postaMensajes).where(and(eq(postaMensajes.id, objetoId), eq(postaMensajes.deleted, false))).limit(1);
	return f[0]?.a ?? null;
}

// Reporta idempotente en la tabla única: si ya reportó devuelve false (200),
// si no true (201). Lo propio es 400; objeto ausente es 404.
// PENDIENTE (MOD-01): N de reportes distintos que oculta preventivo hasta
// revisión, sin decidir — no se oculta nada automáticamente.
export async function reportar(
	reporterId: string,
	objetoTipo: ObjetoReporte,
	objetoId: string,
	motivo: MotivoReporte,
	detalle: string | null
): Promise<boolean> {
	const dueno = await duenoDe(objetoTipo, objetoId);
	if (!dueno) throw new HTTPException(404, { message: 'No encontrado' });
	if (dueno === reporterId)
		throw new HTTPException(400, { message: 'Datos inválidos: no podés reportar lo propio' });
	const existe = await orm()
		.select({ id: reportes.id })
		.from(reportes)
		.where(and(eq(reportes.objetoTipo, objetoTipo), eq(reportes.objetoId, objetoId), eq(reportes.reporterId, reporterId)))
		.limit(1);
	if (existe[0]) return false;
	const ins = await orm()
		.insert(reportes)
		.values({ objetoTipo, objetoId, reporterId, motivo, detalle })
		.onConflictDoNothing()
		.returning({ id: reportes.id });
	return ins.length > 0;
}

// Motivo texto libre 1–200 recortado; vacío o largo es 400.
export function validarMotivo(raw: unknown): string {
	const t = typeof raw === 'string' ? raw.trim() : '';
	if (!t || t.length > REPORTE_LIMITS.motivo.max)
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

// Lista paginada de reportes de postas desde la tabla única (limit/offset ya
// acotados por paginacion(), base admin). Forma igual que antes + detalle.
// estado filtra por allowlist (pendiente|revisado|descartado); inválido es 400.
export async function listarReportes(
	limit: number,
	offset: number,
	estado?: string
): Promise<{ filas: Record<string, unknown>[]; total: string }> {
	const e = (estado ?? '').trim();
	if (e && !esEstadoReporte(e))
		throw new HTTPException(400, {
			message: `Datos inválidos: estado vale ${ESTADOS_REPORTE.join(', ')}`
		});
	const conds = [eq(reportes.objetoTipo, 'posta')];
	if (e) conds.push(eq(reportes.estado, e as EstadoReporte));
	const filas = await orm()
		.select({
			id: reportes.id,
			posta_id: reportes.objetoId,
			posta_titulo: postas.titulo,
			reporter_id: reportes.reporterId,
			reporter_username: users.username,
			motivo: reportes.motivo,
			detalle: reportes.detalle,
			estado: reportes.estado,
			created_at: reportes.createdAt
		})
		.from(reportes)
		.innerJoin(postas, eq(postas.id, reportes.objetoId))
		.innerJoin(users, eq(users.id, reportes.reporterId))
		.where(and(...conds))
		.orderBy(desc(reportes.createdAt))
		.limit(limit)
		.offset(offset);
	const conteo = await orm().select({ total: sql<string>`COUNT(*)`.as('total') }).from(reportes).where(and(...conds));
	return { filas: filas as Record<string, unknown>[], total: String(conteo[0]?.total ?? '0') };
}

// Fila de reporte por id; ausente es 404. Lo usa PATCH /admin/reportes/:id
// (MOD-03) para resolver el objeto antes de delegar en actuar().
export async function obtenerReportePorId(id: string): Promise<{ objetoTipo: ObjetoReporte; objetoId: string }> {
	const filas = await orm()
		.select({ objetoTipo: reportes.objetoTipo, objetoId: reportes.objetoId })
		.from(reportes)
		.where(eq(reportes.id, id))
		.limit(1);
	if (!filas[0]) throw new HTTPException(404, { message: 'No encontrado' });
	return filas[0] as { objetoTipo: ObjetoReporte; objetoId: string };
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
		.update(reportes)
		.set({ estado })
		.where(eq(reportes.id, id))
		.returning({ id: reportes.id });
	if (devueltas.length === 0) throw new HTTPException(404, { message: 'No encontrado' });
	const filas = await orm()
		.select({
			id: reportes.id,
			posta_id: reportes.objetoId,
			reporter_id: reportes.reporterId,
			motivo: reportes.motivo,
			detalle: reportes.detalle,
			estado: reportes.estado,
			created_at: reportes.createdAt
		})
		.from(reportes)
		.where(eq(reportes.id, id))
		.limit(1);
	return filas[0] as Record<string, unknown>;
}
