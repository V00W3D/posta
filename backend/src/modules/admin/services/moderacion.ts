// TYPE: Functional
// ROLE: Acciones de moderación sobre la cola de reportes (solo admin).
// RESPONSIBILITY: Agrupar reportes pendientes por objeto y aplicar una acción que cierra los reportes y audita.
// MAIN OPERATION: cola() agrupa pendientes por objeto; actuar() aplica descartar|ocultar|restaurar|advertir|suspender|baja.

import { log } from '../../../config/logger.ts';
import { and, desc, eq, ne, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../../config/pgsql.ts';
import { grupos, postaMensajes, postas, reportes, roles, users } from '../../../schema.ts';
import { revocarUsuario } from '../../auth/services/tokens.ts';
import { auditar } from '../services/auditoria.ts';
import type { ObjetoReporte } from '../../postas/services/reportes.ts';
import { MODERACION_LIMITS } from 'posta-shared';

export const ACCIONES_MOD = [
	'descartar',
	'ocultar',
	'restaurar',
	'advertir',
	'suspender',
	'baja'
] as const;

export type AccionMod = (typeof ACCIONES_MOD)[number];

export function esAccionMod(a: unknown): a is AccionMod {
	return typeof a === 'string' && (ACCIONES_MOD as readonly string[]).includes(a);
}

// Dueño del objeto: a quién afecta la acción (posta su autor, perfil el
// propio usuario, grupo su creador, mensaje su autor). Ausente es null.
async function duenoDe(objetoTipo: ObjetoReporte, objetoId: string): Promise<string | null> {
	if (objetoTipo === 'posta') {
		const f = await orm().select({ a: postas.authorId }).from(postas).where(eq(postas.id, objetoId)).limit(1);
		return f[0]?.a ?? null;
	}
	if (objetoTipo === 'perfil') {
		const f = await orm().select({ a: users.id }).from(users).where(eq(users.id, objetoId)).limit(1);
		return f[0]?.a ?? null;
	}
	if (objetoTipo === 'grupo') {
		const f = await orm().select({ a: grupos.creadoPor }).from(grupos).where(eq(grupos.id, objetoId)).limit(1);
		return f[0]?.a ?? null;
	}
	const f = await orm().select({ a: postaMensajes.authorId }).from(postaMensajes).where(eq(postaMensajes.id, objetoId)).limit(1);
	return f[0]?.a ?? null;
}

// La cola agrupa reportes pendientes por objeto: contenido, motivos, cantidad
// y autor con su historial (reportes previos contra él y suspensiones).
// Propósito: el admin decide con contexto en una sola llamada.
export async function cola(): Promise<Record<string, unknown>[]> {
	const filas = await orm()
		.select({
			objetoTipo: reportes.objetoTipo,
			objetoId: reportes.objetoId,
			motivo: reportes.motivo,
			detalle: reportes.detalle,
			reporterId: reportes.reporterId,
			createdAt: reportes.createdAt
		})
		.from(reportes)
		.where(eq(reportes.estado, 'pendiente'))
		.orderBy(desc(reportes.createdAt));
	const porObjeto = new Map<string, (typeof filas)[number][]>();
	for (const r of filas) {
		const k = `${r.objetoTipo}:${r.objetoId}`;
		const g = porObjeto.get(k);
		if (g) g.push(r);
		else porObjeto.set(k, [r]);
	}
	const salida: Record<string, unknown>[] = [];
	for (const [clave, rs] of porObjeto) {
		const [objetoTipo, objetoId] = clave.split(':') as [ObjetoReporte, string];
		const dueno = await duenoDe(objetoTipo, objetoId);
		let historial: Record<string, unknown> = { reportes_previos: 0, suspendido_hasta: null };
		if (dueno) {
			const prev = await orm()
				.select({ n: sql<string>`COUNT(*)`.as('n') })
				.from(reportes)
				.where(and(ne(reportes.estado, 'pendiente'), sql`${reportes.objetoId} IN (SELECT "postas"."id" FROM "postas" WHERE "postas"."author_id" = ${dueno}::uuid)`));
			const u = await orm()
				.select({ h: users.suspendidoHasta, m: users.suspensionMotivo })
				.from(users)
				.where(eq(users.id, dueno))
				.limit(1);
			historial = { reportes_previos: Number(prev[0]?.n ?? 0), suspendido_hasta: u[0]?.h ?? null, motivo: u[0]?.m ?? null };
		}
		salida.push({
			objeto_tipo: objetoTipo,
			objeto_id: objetoId,
			n_reportes: rs.length,
			motivos: [...new Set(rs.map((r) => r.motivo))],
			reportes: rs,
			autor_id: dueno,
			historial
		});
	}
	return salida;
}

// Aplica la acción sobre el objeto y cierra sus reportes pendientes con
// quién, cuándo y qué. Si falla, nada se cerró (transacción única).
// Advertir y suspender notifican al afectado (SOC-06 tipo moderacion).
// Un admin no actúa sobre sí mismo ni sobre otro admin (403).
export async function actuar(
	adminId: string,
	ip: string,
	objetoTipo: ObjetoReporte,
	objetoId: string,
	accion: AccionMod,
	opts?: { motivo?: string; dias?: number }
): Promise<Record<string, unknown>> {
	const dueno = await duenoDe(objetoTipo, objetoId);
	if (!dueno) throw new HTTPException(404, { message: 'No encontrado' });
	if (dueno === adminId) throw new HTTPException(403, { message: 'Prohibido' });
	const r = await orm()
		.select({ rol: roles.name })
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(eq(users.id, dueno))
		.limit(1);
	if (r[0]?.rol === 'admin') throw new HTTPException(403, { message: 'Prohibido' });

	const motivo = (opts?.motivo ?? '').trim().slice(0, MODERACION_LIMITS.motivo.max) || null;
	if ((accion === 'suspender' || accion === 'advertir' || accion === 'baja') && !motivo)
		throw new HTTPException(400, { message: 'Datos inválidos: el motivo es obligatorio' });

	if (accion === 'ocultar' && objetoTipo !== 'posta' && objetoTipo !== 'mensaje')
		throw new HTTPException(400, { message: 'Datos inválidos: solo postas y mensajes se ocultan' });
	if (accion === 'restaurar' && objetoTipo !== 'posta' && objetoTipo !== 'mensaje')
		throw new HTTPException(400, { message: 'Datos inválidos: solo postas y mensajes se restauran' });
	if (accion === 'suspender') {
		const dias = opts?.dias ?? 7;
		if (!Number.isInteger(dias) || dias < 1 || dias > 365)
			throw new HTTPException(400, { message: 'Datos inválidos: los días van de 1 a 365' });
	}

	await orm().transaction(async (t) => {
		if (accion === 'descartar') {
			// MOD-02 CA-MOD-02-01: descartar levanta el ocultamiento
			// (preventivo o manual) del objeto reportado.
			if (objetoTipo === 'posta')
				await t.update(postas).set({ deleted: false, deletedAt: null }).where(eq(postas.id, objetoId));
			else if (objetoTipo === 'mensaje')
				await t.update(postaMensajes).set({ deleted: false, deletedAt: null }).where(eq(postaMensajes.id, objetoId));
		} else if (accion === 'ocultar') {
			if (objetoTipo === 'posta')
				await t.update(postas).set({ deleted: true, deletedAt: sql`now()` }).where(eq(postas.id, objetoId));
			else
				await t.update(postaMensajes).set({ deleted: true, deletedAt: sql`now()` }).where(eq(postaMensajes.id, objetoId));
		} else if (accion === 'restaurar') {
			if (objetoTipo === 'posta')
				await t.update(postas).set({ deleted: false, deletedAt: null }).where(eq(postas.id, objetoId));
			else
				await t.update(postaMensajes).set({ deleted: false, deletedAt: null }).where(eq(postaMensajes.id, objetoId));
			await t.update(users).set({ suspendidoHasta: null, suspensionMotivo: null }).where(eq(users.id, dueno));
		} else if (accion === 'suspender') {
			const dias = opts?.dias ?? 7;
			const hasta = new Date(Date.now() + dias * 24 * 60 * 60 * 1000);
			await t.update(users).set({ suspendidoHasta: hasta, suspensionMotivo: motivo }).where(eq(users.id, dueno));
		} else if (accion === 'baja') {
			await t
				.update(users)
				.set({ deleted: true, deletedAt: sql`now()`, bajaMotivo: 'admin', suspendidoHasta: null, suspensionMotivo: null })
				.where(and(eq(users.id, dueno), eq(users.deleted, false)));
		}
		await t
			.update(reportes)
			.set({ estado: accion === 'descartar' ? 'descartado' : 'revisado', resueltoPor: adminId, resueltoAt: sql`now()`, accion })
			.where(and(eq(reportes.objetoTipo, objetoTipo), eq(reportes.objetoId, objetoId), eq(reportes.estado, 'pendiente')));
	});
	// Fuera de la transacción: revocar sesiones y notificar (si fallan, la
	// acción igual quedó; se reintenta o se registra en el log).
	if (accion === 'suspender' || accion === 'baja') {
		try {
			await revocarUsuario(dueno, 'session');
		} catch (e) {
			log.info(JSON.stringify({ evento: 'revocar sesiones falló tras moderación', userId: dueno, accion, error: String(e) }));
		}
	}
	if (accion === 'advertir' || accion === 'suspender') {
		try {
			const { notificar } = await import('../../social/notificaciones.ts');
			await notificar({ destinatario: dueno, tipo: 'moderacion', actor: adminId, objetoTipo, objetoId: dueno, agrupaClave: `moderacion:${accion}:${dueno}` });
		} catch (e) {
			log.info(JSON.stringify({ evento: 'notificar moderación falló', userId: dueno, accion, error: String(e) }));
		}
	}
	// MOD-03: constancia inalterable de la acción (reemplaza el log suelto).
	await auditar(adminId, `moderacion_${accion}`, { tipo: objetoTipo, id: objetoId }, { motivo, dias: opts?.dias ?? null }, ip);
	return { objeto_tipo: objetoTipo, objeto_id: objetoId, accion, autor_id: dueno };
}

// Levanta una suspensión antes del plazo (restaurar también lo hace).
export async function levantarSuspension(adminId: string, ip: string, userId: string): Promise<Record<string, unknown>> {
	if (userId === adminId) throw new HTTPException(403, { message: 'Prohibido' });
	const devueltas = await orm()
		.update(users)
		.set({ suspendidoHasta: null, suspensionMotivo: null })
		.where(eq(users.id, userId))
		.returning({ id: users.id });
	if (!devueltas[0]) throw new HTTPException(404, { message: 'No encontrado' });
	await auditar(adminId, 'moderacion_levantar_suspension', { tipo: 'usuario', id: userId }, null, ip);
	return { user_id: userId, accion: 'levantar-suspension' };
}

// ¿Suspensión vigente? null = puede pasar; el hasta = bloqueado.
export function suspensionVigente(hasta: Date | string | null): Date | null {
	if (!hasta) return null;
	const h = hasta instanceof Date ? hasta : new Date(hasta);
	if (Number.isNaN(h.getTime()) || h.getTime() <= Date.now()) return null;
	return h;
}
