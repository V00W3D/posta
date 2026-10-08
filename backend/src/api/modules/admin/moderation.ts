// TYPE: Functional
// ROLE: Categorías y cola de moderación.
// RESPONSIBILITY: Alta/baja de categorías y actuar sobre reportes.
// MAIN OPERATION: createCategoryRecord, fetchQueue, applyModeration, liftUserSuspension.

import { and, desc, eq, ne, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { log } from '../../../api/telemetry.ts';
import { orm } from '../../../db.ts';
import { categories, postMessages, posts } from '../../../schema/posts.ts';
import { groups } from '../../../schema/groups.ts';
import { reports } from '../../../schema/moderation.ts';
import { roles, users } from '../../../schema/auth.ts';
import { CATEGORY_LIMITS, MODERATION_LIMITS } from '../../../contracts/index.ts';
import { revokeUser } from '../auth/tokens.ts';
import { type ReportObject } from '../posts/reports.ts';
import { audit, type AuditedObject } from './audit.ts';
import { nowMs } from '../../../time.ts';

/** Datos para dar de alta una categoría. */
export type NewCategory = {
	slug: string;
	label_es: string;
	label_en?: string;
	accent_hex?: string;
	icon?: string;
}

// Da de alta una categoría activa; slug único (minúsculas, sin espacios).
// Propósito: el admin agrega sin tocar catálogos por SQL ni migraciones.
/**
 * Da de alta una categoría activa con slug único.
 * @param raw - Slug y etiquetas de la categoría.
 * @returns Fila creada (slug, etiqueta y estado).
 * @throws HTTPException 400 si los datos son inválidos; 409 si ya existe.
 */
/** Símbolo exportado `createCategoryRecord`. */
export const createCategoryRecord = async (raw: NewCategory): Promise<Record<string, unknown>> => {
	const slug = raw.slug.trim().toLowerCase();
	if (!new RegExp(`^[a-z0-9_]{${CATEGORY_LIMITS.slug.min},${CATEGORY_LIMITS.slug.max}}$`).test(slug))
		throw new HTTPException(400, { message: 'Datos inválidos: slug vale [a-z0-9_] de 2 a 40' });
	const spanishLabel = raw.label_es.trim();
	if (spanishLabel.length < CATEGORY_LIMITS.label.min || spanishLabel.length > CATEGORY_LIMITS.label.max)
		throw new HTTPException(400, { message: 'Datos inválidos: label_es debe medir 2 a 60 caracteres' });
	try {
		const rows = await orm()
			.insert(categories)
			.values({
				slug,
				labelEs: spanishLabel,
				labelEn: raw.label_en?.trim() || spanishLabel,
				accentHex: raw.accent_hex?.trim() || '#888888',
				icon: raw.icon?.trim() || 'tag'
			} as never)
			.returning({ slug: categories.slug, label_es: categories.labelEs, active: categories.active });
		return rows[0] as Record<string, unknown>;
	} catch {
		throw new HTTPException(409, { message: 'la categoría ya existe' });
	}
}

// Desactiva sin borrar: deja de ofrecerse en el alta pero sus posts siguen visibles.
// Propósito: una categoría con posts no se elimina (POST-05).
/**
 * Desactiva una categoría sin borrarla: sus posts siguen visibles.
 * @param slug - Slug de la categoría.
 * @returns Fila actualizada (slug y estado).
 * @throws HTTPException 404 si no existe.
 */
/** Símbolo exportado `deactivateCategoryRecord`. */
export const deactivateCategoryRecord = async (slug: string): Promise<Record<string, unknown>> => {
	const rows = await orm()
		.update(categories)
		.set({ active: false })
		.where(eq(categories.slug, slug.trim().toLowerCase()))
		.returning({ slug: categories.slug, active: categories.active });
	if (!rows[0]) throw new HTTPException(404, { message: 'No encontrado' });
	return rows[0] as Record<string, unknown>;
}

/** Acciones de moderación disponibles sobre un objeto reportado. */
export const MOD_ACTIONS = [
	'descartar',
	'ocultar',
	'restaurar',
	'advertir',
	'suspender',
	'baja'
] as const;

/** Acción de moderación válida (un valor de `MOD_ACTIONS`). */
export type ModAction = (typeof MOD_ACTIONS)[number];

/**
 * Dice si un valor es una acción de moderación válida.
 * @param a - Valor a evaluar.
 * @returns `true` si es una `ModAction`.
 */
/** Símbolo exportado `isModAction`. */
export const isModAction = (a: unknown): a is ModAction => {
	return typeof a === 'string' && (MOD_ACTIONS as readonly string[]).includes(a);
}

// Dueño del objeto: a quién afecta la acción (posta su autor, perfil el
// propio usuario, grupo su creador, mensaje su autor). Ausente es null.
const ownerOf = async (objectType: ReportObject, objectId: string): Promise<string | null> => {
	if (objectType === 'posta') {
		const f = await orm().select({ a: posts.authorId }).from(posts).where(eq(posts.id, objectId)).limit(1);
		return f[0]?.a ?? null;
	}
	if (objectType === 'perfil') {
		const f = await orm().select({ a: users.id }).from(users).where(eq(users.id, objectId)).limit(1);
		return f[0]?.a ?? null;
	}
	if (objectType === 'grupo') {
		const f = await orm().select({ a: groups.createdBy }).from(groups).where(eq(groups.id, objectId)).limit(1);
		return f[0]?.a ?? null;
	}
	const f = await orm().select({ a: postMessages.authorId }).from(postMessages).where(eq(postMessages.id, objectId)).limit(1);
	return f[0]?.a ?? null;
}

// La cola agrupa reports pendientes por objeto: contenido, motivos, cantidad
// y autor con su historial (reports previos contra él y suspensiones).
// Propósito: el admin decide con contexto en una sola llamada.
/**
 * Arma la cola de moderación: reports pendientes agrupados por objeto, con autor e historial.
 * @returns Entradas por objeto con cantidad, motivos y contexto del autor.
 */
export const fetchQueue = async (): Promise<Record<string, unknown>[]> => {
	const rows = await orm()
		.select({
			objectType: reports.objectType,
			objectId: reports.objectId,
			motivo: reports.reason,
			details: reports.detail,
			reporterId: reports.reporterId,
			createdAt: reports.createdAt
		})
		.from(reports)
		.where(eq(reports.status, 'pendiente'))
		.orderBy(desc(reports.createdAt));
	const byObject = new Map<string, (typeof rows)[number][]>();
	for (const r of rows) {
		const k = `${r.objectType}:${r.objectId}`;
		const group = byObject.get(k);
		if (group) group.push(r);
		else byObject.set(k, [r]);
	}
	const output: Record<string, unknown>[] = [];
	for (const [key, entries] of byObject) {
		const [objectType, objectId] = key.split(':') as [ReportObject, string];
		const owner = await ownerOf(objectType, objectId);
		let history: Record<string, unknown> = { reportes_previos: 0, suspendido_hasta: null };
		if (owner) {
			const previous = await orm()
				.select({ n: sql<string>`COUNT(*)`.as('n') })
				.from(reports)
				.where(and(ne(reports.status, 'pendiente'), sql`${reports.objectId} IN (SELECT "postas"."id" FROM "postas" WHERE "postas"."author_id" = ${owner}::uuid)`));
			const userRows = await orm()
				.select({ h: users.suspendedUntil, m: users.suspensionReason })
				.from(users)
				.where(eq(users.id, owner))
				.limit(1);
			history = { reportes_previos: Number(previous[0]?.n ?? 0), suspendido_hasta: userRows[0]?.h ?? null, motivo: userRows[0]?.m ?? null };
		}
		output.push({
			objeto_tipo: objectType,
			objeto_id: objectId,
			n_reportes: entries.length,
			motivos: [...new Set(entries.map((r) => r.motivo))],
			reports: entries,
			autor_id: owner,
			historial: history
		});
	}
	return output;
}

// Aplica la acción sobre el objeto y cierra sus reports pendientes con
// quién, cuándo y qué. Si falla, nada se cerró (transacción única).
// Advertir y suspender notifican al afectado (SOC-06 tipo moderacion).
// Un admin no actúa sobre sí mismo ni sobre otro admin (403).
/**
 * Aplica una acción de moderación sobre el objeto y cierra sus reports pendientes en una transacción.
 * @param adminId - Admin que actúa.
 * @param ip - IP del admin para la auditoría.
 * @param objectType - Tipo de objeto reportado.
 * @param objectId - Id del objeto reportado.
 * @param action - Acción a aplicar.
 * @param opts - Motivo obligatorio y días (para suspender).
 * @returns Tipo, id y autor del objeto más la acción aplicada.
 * @throws HTTPException 400 si el motivo falta o la acción no vale para el tipo; 403 si actúa sobre sí mismo u otro admin; 404 si no existe.
 */
/** Símbolo exportado `applyModeration`. */
export const applyModeration = async (
	adminId: string,
	ip: string,
	objectType: ReportObject,
	objectId: string,
	action: ModAction,
	opts?: { motivo?: string; dias?: number }
): Promise<Record<string, unknown>> => {
	const owner = await ownerOf(objectType, objectId);
	if (!owner) throw new HTTPException(404, { message: 'No encontrado' });
	if (owner === adminId) throw new HTTPException(403, { message: 'Prohibido' });
	const r = await orm()
		.select({ rol: roles.name })
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(eq(users.id, owner))
		.limit(1);
	if (r[0]?.rol === 'admin') throw new HTTPException(403, { message: 'Prohibido' });

	const reason = (opts?.motivo ?? '').trim().slice(0, MODERATION_LIMITS.motivo.max) || null;
	// MOD-03 CA-MOD-03-01: toda acción exige motivo (400 sin él).
	if (!reason) throw new HTTPException(400, { message: 'Datos inválidos: el motivo es obligatorio' });

	if (action === 'ocultar' && objectType !== 'posta' && objectType !== 'mensaje')
		throw new HTTPException(400, { message: 'Datos inválidos: solo posts y mensajes se ocultan' });
	if (action === 'restaurar' && objectType !== 'posta' && objectType !== 'mensaje')
		throw new HTTPException(400, { message: 'Datos inválidos: solo posts y mensajes se restauran' });
	if (action === 'suspender') {
		const days = opts?.dias ?? 7;
		if (!Number.isInteger(days) || days < 1 || days > 365)
			throw new HTTPException(400, { message: 'Datos inválidos: los días van de 1 a 365' });
	}

	await orm().transaction(async (t) => {
		if (action === 'descartar') {
			// MOD-02 CA-MOD-02-01: descartar levanta el ocultamiento
			// (preventivo o manual) del objeto reportado.
			if (objectType === 'posta')
				await t.update(posts).set({ deleted: false, deletedAt: null }).where(eq(posts.id, objectId));
			else if (objectType === 'mensaje')
				await t.update(postMessages).set({ deleted: false, deletedAt: null }).where(eq(postMessages.id, objectId));
		} else if (action === 'ocultar') {
			if (objectType === 'posta')
				await t.update(posts).set({ deleted: true, deletedAt: sql`now()` }).where(eq(posts.id, objectId));
			else
				await t.update(postMessages).set({ deleted: true, deletedAt: sql`now()` }).where(eq(postMessages.id, objectId));
		} else if (action === 'restaurar') {
			if (objectType === 'posta')
				await t.update(posts).set({ deleted: false, deletedAt: null }).where(eq(posts.id, objectId));
			else
				await t.update(postMessages).set({ deleted: false, deletedAt: null }).where(eq(postMessages.id, objectId));
			await t.update(users).set({ suspendedUntil: null, suspensionReason: null }).where(eq(users.id, owner));
		} else if (action === 'suspender') {
			const days = opts?.dias ?? 7;
			const until = new Date(nowMs() + days * 24 * 60 * 60 * 1000);
			await t.update(users).set({ suspendedUntil: until, suspensionReason: reason }).where(eq(users.id, owner));
		} else if (action === 'baja') {
			await t
				.update(users)
				.set({ deleted: true, deletedAt: sql`now()`, deactivationReason: 'admin', suspendedUntil: null, suspensionReason: null })
				.where(and(eq(users.id, owner), eq(users.deleted, false)));
		}
		await t
			.update(reports)
			.set({ status: action === 'descartar' ? 'descartado' : 'revisado', resolvedBy: adminId, resolvedAt: sql`now()`, action: action })
			.where(and(eq(reports.objectType, objectType), eq(reports.objectId, objectId), eq(reports.status, 'pendiente')));
	});
	// Fuera de la transacción: revocar sesiones y notify (si fallan, la
	// acción igual quedó; se reintenta o se registra en el log).
	if (action === 'suspender' || action === 'baja') {
		try {
			await revokeUser(owner, 'session');
		} catch (e) {
			log.info(JSON.stringify({ evento: 'revocar sesiones falló tras moderación', userId: owner, accion: action, error: String(e) }));
		}
	}
	if (action === 'advertir' || action === 'suspender') {
		try {
			const { notify } = await import('../social/notifications-svc.ts');
			await notify({ destinatario: owner, type: 'moderacion', actor: adminId, objectType: objectType, objectId: objectId, agrupaKey: `moderacion:${action}:${owner}` });
		} catch (e) {
			log.info(JSON.stringify({ evento: 'notify moderación falló', userId: owner, accion: action, error: String(e) }));
		}
	}
	// MOD-03: constancia inalterable de la acción (reemplaza el log suelto).
	await audit(adminId, `moderacion_${action}`, { tipo: objectType, id: objectId }, { motivo: reason, dias: opts?.dias ?? null }, ip);
	return { objeto_tipo: objectType, objeto_id: objectId, action: action, autor_id: owner };
}

// Levanta una suspensión antes del plazo (restaurar también lo hace).
/**
 * Levanta la suspensión de un usuario antes del plazo.
 * @param adminId - Admin que actúa.
 * @param ip - IP del admin para la auditoría.
 * @param userId - Usuario suspendido.
 * @returns Id del usuario y acción aplicada.
 * @throws HTTPException 403 si actúa sobre sí mismo; 404 si no existe.
 */
/** Símbolo exportado `liftUserSuspension`. */
export const liftUserSuspension = async (adminId: string, ip: string, userId: string): Promise<Record<string, unknown>> => {
	if (userId === adminId) throw new HTTPException(403, { message: 'Prohibido' });
	const updated = await orm()
		.update(users)
		.set({ suspendedUntil: null, suspensionReason: null })
		.where(eq(users.id, userId))
		.returning({ id: users.id });
	if (!updated[0]) throw new HTTPException(404, { message: 'No encontrado' });
	await audit(adminId, 'moderacion_levantar_suspension', { tipo: 'usuario', id: userId }, null, ip);
	return { user_id: userId, action: 'levantar-suspension' };
}

// ¿Suspensión vigente? null = puede pasar; el hasta = bloqueado.
