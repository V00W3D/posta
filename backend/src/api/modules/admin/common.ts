// TYPE: Functional
// ROLE: Lógica compartida de admin: usuarios, categorías, moderación y auditoría.
// RESPONSIBILITY: Operar usuarios/categorías/cola de moderación y auditar sin nada de HTTP.
// MAIN OPERATION: listarUsuarios/cambiarRol/darDeBaja/restaurar + crearCategoria + cola/actuar + auditar.

import { and, desc, eq, lt, ne, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';
import { log } from '../../../api/telemetry.ts';
import { orm, type Db } from '../../../db.ts';
import { auditLog, categories, groups, postMessages, posts, plots, reports, roles, users } from '../../../schema.ts';
import { CATEGORY_LIMITS, MODERATION_LIMITS, ROLE } from 'posta-shared';
import { revokeUser } from '../auth/common.ts';
import { releasePlot } from '../world/common.ts';
import type { ReportObject } from '../posts/common.ts';

/** Entrada para cambiar el rol de un usuario (`admin` o `user`). */
export const ChangeRoleInput = v.object({
	role: v.pipe(v.string(), v.minLength(1, 'el rol es obligatorio'))
});

/** Entrada para dar de alta una categoría. */
export const NewCategoryInput = v.object({
	slug: v.pipe(v.string(), v.minLength(1, 'el slug es obligatorio')),
	label_es: v.pipe(v.string(), v.minLength(1, 'el nombre es obligatorio')),
	label_en: v.optional(v.string()),
	accent_hex: v.optional(v.string()),
	icon: v.optional(v.string())
});

// Texto único del contrato para rol inválido (lo usan la validación previa y el resguardo post-lookup).
const INVALID_ROLE = `Datos inválidos: role vale ${ROLE.join(' o ')}`;

const isLastAdmin = async (id: string): Promise<boolean> => {
	const rows = await orm()
		.select({
			otros: sql<string>`COUNT(*) FILTER (WHERE ${users.id} <> ${id})`.as('otros'),
			propio: sql<string>`COUNT(*) FILTER (WHERE ${users.id} = ${id})`.as('propio')
		})
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(and(eq(roles.name, 'admin'), eq(users.deleted, false)));
	const r = rows[0];
	if (!r) return false;
	return Number(r.propio) > 0 && Number(r.otros) + Number(r.propio) <= 1;
}

// Lista con buscador (q en username/email, case-insensitive) y filtros rol/estado/tipo.
// Devuelve tipo_cuenta y deleted; jamás pass_hash/tokens/teléfonos sin verificar
// (no se seleccionan: vphone/phone quedan fuera a propósito).
/** Filtros del listado de usuarios (buscador por username/email, rol, estado y tipo). */
export type AdminFilters = {
	q?: string;
	rol?: string;
	estado?: string;
	tipo?: string;
}
/**
 * Lista usuarios con buscador y filtros, sin exponer hashes ni tokens.
 * @param limit - Cantidad máxima de filas.
 * @param offset - Desplazamiento para paginar.
 * @param filters - Buscador y filtros de rol, estado y tipo.
 * @returns Filas y total como claves del contrato.
 */
/** Símbolo exportado `listUsersAdmin`. */
export const listUsersAdmin = async (
	limit: number,
	offset: number,
	filters: AdminFilters = {}
): Promise<{ filas: Record<string, unknown>[]; total: string }> => { // WIRE: filas/total son claves JSON del contrato, se mantienen.
	const conditions: ReturnType<typeof eq>[] = [];
	if (filters.q?.trim()) {
		const q = `%${filters.q.trim().toLowerCase()}%`;
		conditions.push(sql`(${sql`lower(${users.username})`} LIKE ${q} OR ${sql`lower(${users.email})`} LIKE ${q})` as unknown as ReturnType<typeof eq>);
	}
	if (filters.rol === 'admin' || filters.rol === 'user')
		conditions.push(eq(roles.name, filters.rol) as unknown as ReturnType<typeof eq>);
	if (filters.tipo === 'persona' || filters.tipo === 'empresa')
		conditions.push(eq(users.accountType, filters.tipo) as unknown as ReturnType<typeof eq>);
	if (filters.estado === 'activo') conditions.push(eq(users.deleted, false));
	else if (filters.estado === 'baja') conditions.push(eq(users.deleted, true));
	else conditions.push(eq(users.deleted, false));
	const whereClause = and(...conditions);
	const rows = await orm()
		.select({
			id: users.id,
			username: users.username,
			email: users.email,
			role: roles.name,
			tipo_cuenta: users.accountType,
			deleted: users.deleted,
			created_at: users.createdAt
		})
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(whereClause)
		.orderBy(desc(users.createdAt))
		.limit(limit)
		.offset(offset);
	const total = await orm()
		.select({ n: sql<string>`COUNT(*)`.as('n') })
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(whereClause);
	return { filas: rows, total: String(total[0]?.n ?? rows.length) };
}

// Cambia el rol (admin|user); al último admin es 409, y auto-quite también es 409.
// Propósito: frena dejar el sistema sin admin y que un admin se saque el rol a sí mismo por error.
/**
 * Cambia el rol de un usuario cuidando no dejar el sistema sin admin.
 * @param id - Usuario afectado.
 * @param rawRole - Rol nuevo (`admin` o `user`).
 * @param actorId - Admin que actúa (no puede quitarse su propio rol).
 * @returns Fila actualizada del usuario.
 * @throws HTTPException 400 si el rol es inválido; 404 si no existe; 409 si es el último admin.
 */
/** Símbolo exportado `updateUserRole`. */
export const updateUserRole = async (
	id: string,
	rawRole: string,
	actorId?: string
): Promise<Record<string, unknown>> => {
	const role = rawRole.trim();
	if (!(ROLE as readonly string[]).includes(role))
		throw new HTTPException(400, { message: INVALID_ROLE });
	if (actorId && actorId === id && role === 'user') {
		throw new HTTPException(409, {
			message: 'no podés quitarte tu propio rol de admin, pasáselo primero a otro'
		});
	}
	if (role === 'user' && (await isLastAdmin(id))) {
		throw new HTTPException(409, {
			message: 'no podés sacarle el rol al último admin, pasale primero el rol a otro'
		});
	}
	const roleRows = await orm()
		.select({ id: roles.id })
		.from(roles)
		.where(eq(roles.name, role))
		.limit(1);
	if (!roleRows[0]) throw new HTTPException(400, { message: INVALID_ROLE });
	const updated = await orm()
		.update(users)
		.set({ roleId: roleRows[0].id })
		.where(and(eq(users.id, id), eq(users.deleted, false)))
		.returning({ id: users.id });
	if (updated.length === 0) throw new HTTPException(404, { message: 'No encontrado' });
	const rows = await orm()
		.select({
			id: users.id,
			username: users.username,
			email: users.email,
			role: roles.name,
			tipo_cuenta: users.accountType,
			deleted: users.deleted,
			created_at: users.createdAt
		})
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(eq(users.id, id))
		.limit(1);
	const row = rows[0];
	if (!row) throw new HTTPException(404, { message: 'No encontrado' });
	return row as Record<string, unknown>;
}

// Baja lógica por admin; al último admin es 409. Libera la parcela sin mover
// a nadie, revoca las sesiones (tokens) y oculta perfil/posts/caja.
// AUTH-12: motivo 'admin' — el login no la restaura sola (solo la voluntaria).
/**
 * Da de baja un usuario: marca borrado, reserva su parcela y revoca sus sesiones.
 * @param id - Usuario a dar de baja.
 * @throws HTTPException 404 si no existe; 409 si es el último admin.
 */
/** Símbolo exportado `deactivateUser`. */
export const deactivateUser = async (id: string): Promise<void> => {
	if (await isLastAdmin(id)) {
		throw new HTTPException(409, {
			message: 'no podés borrar al último admin, pasale primero el rol a otro'
		});
	}
	await orm().transaction(async (t) => {
		const updated = await t
			.update(users)
			.set({ deleted: true, deletedAt: sql`now()`, deactivationReason: 'admin' })
			.where(and(eq(users.id, id), eq(users.deleted, false)))
			.returning({ id: users.id });
		if (updated.length === 0) throw new HTTPException(404, { message: 'No encontrado' });
		await releasePlot(t, id);
	});
	await revokeUser(id, 'session');
}

// Restaura una baja lógica (mínimo ADM-01: no existía restaurar).
// Propósito: vuelve deleted=false y la parcela reservada a ocupada.
/**
 * Restaura una baja lógica y reocupa su parcela reservada.
 * @param id - Usuario a restaurar.
 * @returns Fila actualizada del usuario.
 * @throws HTTPException 404 si no existe.
 */
/** Símbolo exportado `restoreDeletedUser`. */
export const restoreDeletedUser = async (id: string): Promise<Record<string, unknown>> => {
	const updated = await orm()
		.update(users)
		.set({ deleted: false, deletedAt: null, deactivationReason: null })
		.where(eq(users.id, id))
		.returning({ id: users.id });
	if (updated.length === 0) throw new HTTPException(404, { message: 'No encontrado' });
	await orm()
		.update(plots)
		.set({ status: 'ocupada', releasedAt: null })
		.where(and(eq(plots.occupantId, id), eq(plots.occupantType, 'usuario')));
	const rows = await orm()
		.select({
			id: users.id,
			username: users.username,
			email: users.email,
			role: roles.name,
			tipo_cuenta: users.accountType,
			deleted: users.deleted,
			created_at: users.createdAt
		})
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(eq(users.id, id))
		.limit(1);
	return rows[0] as Record<string, unknown>;
}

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
		throw new HTTPException(400, { message: 'Datos inválidos: label_es mide 2 a 60 caracteres' });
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
			const until = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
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
			const { notify } = await import('../social/common.ts');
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
/**
 * Dice si una suspensión sigue vigente.
 * @param until - Fin de la suspensión (fecha o texto).
 * @returns La fecha si bloquea, o `null` si ya pasó o es inválida.
 */
/** Símbolo exportado `activeSuspension`. */
export const activeSuspension = (until: Date | string | null): Date | null => {
	if (!until) return null;
	const h = until instanceof Date ? until : new Date(until);
	if (Number.isNaN(h.getTime()) || h.getTime() <= Date.now()) return null;
	return h;
}