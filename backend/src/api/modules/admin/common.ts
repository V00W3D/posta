// TYPE: Functional
// ROLE: Lógica compartida de admin: usuarios, categorías, moderación y auditoría.
// RESPONSIBILITY: Operar usuarios/categorías/cola de moderación y auditar sin nada de HTTP.
// MAIN OPERATION: listarUsuarios/cambiarRol/darDeBaja/restaurar + crearCategoria + cola/actuar + auditar.

import { and, desc, eq, lt, ne, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';
import { log } from '../../../api/telemetry.ts';
import { orm, type Db } from '../../../db.ts';
import { auditoria, categorias, grupos, postaMensajes, postas, parcelas, reportes, roles, users } from '../../../schema.ts';
import { CATEGORIA_LIMITS, MODERACION_LIMITS, ROL } from 'posta-shared';
import { revocarUsuario } from '../auth/common.ts';
import { liberarParcela } from '../world/common.ts';
import type { ObjetoReporte } from '../postas/common.ts';

export const CambiarRolInput = v.object({
	role: v.pipe(v.string(), v.minLength(1, 'el rol es obligatorio'))
});

export const NuevaCategoriaInput = v.object({
	slug: v.pipe(v.string(), v.minLength(1, 'el slug es obligatorio')),
	label_es: v.pipe(v.string(), v.minLength(1, 'el nombre es obligatorio')),
	label_en: v.optional(v.string()),
	accent_hex: v.optional(v.string()),
	icon: v.optional(v.string())
});

// Texto único del contrato para rol inválido (lo usan la validación previa y el resguardo post-lookup).
const ROL_INVALIDO = `Datos inválidos: role vale ${ROL.join(' o ')}`;

const esUltimoAdmin = async (id: string): Promise<boolean> => {
	const filas = await orm()
		.select({
			otros: sql<string>`COUNT(*) FILTER (WHERE ${users.id} <> ${id})`.as('otros'),
			propio: sql<string>`COUNT(*) FILTER (WHERE ${users.id} = ${id})`.as('propio')
		})
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(and(eq(roles.name, 'admin'), eq(users.deleted, false)));
	const r = filas[0];
	if (!r) return false;
	return Number(r.propio) > 0 && Number(r.otros) + Number(r.propio) <= 1;
}

// Lista con buscador (q en username/email, case-insensitive) y filtros rol/estado/tipo.
// Devuelve tipo_cuenta y deleted; jamás pass_hash/tokens/teléfonos sin verificar
// (no se seleccionan: vphone/phone quedan fuera a propósito).
export type FiltrosAdmin = {
	q?: string;
	rol?: string;
	estado?: string;
	tipo?: string;
}
export const listarUsuarios = async (
	limit: number,
	offset: number,
	filtros: FiltrosAdmin = {}
): Promise<{ filas: Record<string, unknown>[]; total: string }> => {
	const conds: ReturnType<typeof eq>[] = [];
	if (filtros.q?.trim()) {
		const q = `%${filtros.q.trim().toLowerCase()}%`;
		conds.push(sql`(${sql`lower(${users.username})`} LIKE ${q} OR ${sql`lower(${users.email})`} LIKE ${q})` as unknown as ReturnType<typeof eq>);
	}
	if (filtros.rol === 'admin' || filtros.rol === 'user')
		conds.push(eq(roles.name, filtros.rol) as unknown as ReturnType<typeof eq>);
	if (filtros.tipo === 'persona' || filtros.tipo === 'empresa')
		conds.push(eq(users.tipoCuenta, filtros.tipo) as unknown as ReturnType<typeof eq>);
	if (filtros.estado === 'activo') conds.push(eq(users.deleted, false));
	else if (filtros.estado === 'baja') conds.push(eq(users.deleted, true));
	else conds.push(eq(users.deleted, false));
	const donde = and(...conds);
	const filas = await orm()
		.select({
			id: users.id,
			username: users.username,
			email: users.email,
			role: roles.name,
			tipo_cuenta: users.tipoCuenta,
			deleted: users.deleted,
			created_at: users.createdAt
		})
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(donde)
		.orderBy(desc(users.createdAt))
		.limit(limit)
		.offset(offset);
	const total = await orm()
		.select({ n: sql<string>`COUNT(*)`.as('n') })
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(donde);
	return { filas, total: String(total[0]?.n ?? filas.length) };
}

// Cambia el rol (admin|user); al último admin es 409, y auto-quite también es 409.
// Propósito: frena dejar el sistema sin admin y que un admin se saque el rol a sí mismo por error.
export const cambiarRol = async (
	id: string,
	roleRaw: string,
	actorId?: string
): Promise<Record<string, unknown>> => {
	const role = roleRaw.trim();
	if (!(ROL as readonly string[]).includes(role))
		throw new HTTPException(400, { message: ROL_INVALIDO });
	if (actorId && actorId === id && role === 'user') {
		throw new HTTPException(409, {
			message: 'no podés quitarte tu propio rol de admin, pasáselo primero a otro'
		});
	}
	if (role === 'user' && (await esUltimoAdmin(id))) {
		throw new HTTPException(409, {
			message: 'no podés sacarle el rol al último admin, pasale primero el rol a otro'
		});
	}
	const rolFilas = await orm()
		.select({ id: roles.id })
		.from(roles)
		.where(eq(roles.name, role))
		.limit(1);
	if (!rolFilas[0]) throw new HTTPException(400, { message: ROL_INVALIDO });
	const devueltas = await orm()
		.update(users)
		.set({ roleId: rolFilas[0].id })
		.where(and(eq(users.id, id), eq(users.deleted, false)))
		.returning({ id: users.id });
	if (devueltas.length === 0) throw new HTTPException(404, { message: 'No encontrado' });
	const filas = await orm()
		.select({
			id: users.id,
			username: users.username,
			email: users.email,
			role: roles.name,
			tipo_cuenta: users.tipoCuenta,
			deleted: users.deleted,
			created_at: users.createdAt
		})
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(eq(users.id, id))
		.limit(1);
	const fila = filas[0];
	if (!fila) throw new HTTPException(404, { message: 'No encontrado' });
	return fila as Record<string, unknown>;
}

// Baja lógica por admin; al último admin es 409. Libera la parcela sin mover
// a nadie, revoca las sesiones (tokens) y oculta perfil/postas/caja.
// AUTH-12: motivo 'admin' — el login no la restaura sola (solo la voluntaria).
export const darDeBaja = async (id: string): Promise<void> => {
	if (await esUltimoAdmin(id)) {
		throw new HTTPException(409, {
			message: 'no podés borrar al último admin, pasale primero el rol a otro'
		});
	}
	await orm().transaction(async (t) => {
		const devueltas = await t
			.update(users)
			.set({ deleted: true, deletedAt: sql`now()`, bajaMotivo: 'admin' })
			.where(and(eq(users.id, id), eq(users.deleted, false)))
			.returning({ id: users.id });
		if (devueltas.length === 0) throw new HTTPException(404, { message: 'No encontrado' });
		await liberarParcela(t, id);
	});
	await revocarUsuario(id, 'session');
}

// Restaura una baja lógica (mínimo ADM-01: no existía restaurar).
// Propósito: vuelve deleted=false y la parcela reservada a ocupada.
export const restaurar = async (id: string): Promise<Record<string, unknown>> => {
	const devueltas = await orm()
		.update(users)
		.set({ deleted: false, deletedAt: null, bajaMotivo: null })
		.where(eq(users.id, id))
		.returning({ id: users.id });
	if (devueltas.length === 0) throw new HTTPException(404, { message: 'No encontrado' });
	await orm()
		.update(parcelas)
		.set({ estado: 'ocupada', liberadaAt: null })
		.where(and(eq(parcelas.ocupanteId, id), eq(parcelas.ocupanteTipo, 'usuario')));
	const filas = await orm()
		.select({
			id: users.id,
			username: users.username,
			email: users.email,
			role: roles.name,
			tipo_cuenta: users.tipoCuenta,
			deleted: users.deleted,
			created_at: users.createdAt
		})
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(eq(users.id, id))
		.limit(1);
	return filas[0] as Record<string, unknown>;
}

export type ObjetoAuditado = {
	tipo?: string | null;
	id?: string | null;
}

type T = Omit<Db, 'transaction'> | Db;
const db = (externa?: T): T => {
	return (externa ?? orm()) as T;
}

// Propósito: deja constancia inalterable de una acción admin. Si la
// inserción falla, lo lleva al log sin romper la acción principal.
export const auditar = async (
	actorId: string | null,
	accion: string,
	objeto?: ObjetoAuditado,
	detalle?: Record<string, unknown> | null,
	ip?: string | null,
	externa?: T
): Promise<void> => {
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
export const limpiarAuditoria = async (externa?: T): Promise<number> => {
	const d = db(externa);
	const filas = await d
		.delete(auditoria)
		.where(lt(auditoria.createdAt, sql`now() - interval '1 year'`))
		.returning({ id: auditoria.id });
	return filas.length;
}

export type NuevaCategoria = {
	slug: string;
	label_es: string;
	label_en?: string;
	accent_hex?: string;
	icon?: string;
}

// Da de alta una categoría activa; slug único (minúsculas, sin espacios).
// Propósito: el admin agrega sin tocar catálogos por SQL ni migraciones.
export const crearCategoria = async (raw: NuevaCategoria): Promise<Record<string, unknown>> => {
	const slug = raw.slug.trim().toLowerCase();
	if (!new RegExp(`^[a-z0-9_]{${CATEGORIA_LIMITS.slug.min},${CATEGORIA_LIMITS.slug.max}}$`).test(slug))
		throw new HTTPException(400, { message: 'Datos inválidos: slug vale [a-z0-9_] de 2 a 40' });
	const labelEs = raw.label_es.trim();
	if (labelEs.length < CATEGORIA_LIMITS.label.min || labelEs.length > CATEGORIA_LIMITS.label.max)
		throw new HTTPException(400, { message: 'Datos inválidos: label_es mide 2 a 60 caracteres' });
	try {
		const filas = await orm()
			.insert(categorias)
			.values({
				slug,
				labelEs,
				labelEn: raw.label_en?.trim() || labelEs,
				accentHex: raw.accent_hex?.trim() || '#888888',
				icon: raw.icon?.trim() || 'tag'
			} as never)
			.returning({ slug: categorias.slug, label_es: categorias.labelEs, active: categorias.active });
		return filas[0] as Record<string, unknown>;
	} catch {
		throw new HTTPException(409, { message: 'la categoría ya existe' });
	}
}

// Desactiva sin borrar: deja de ofrecerse en el alta pero sus postas siguen visibles.
// Propósito: una categoría con postas no se elimina (POST-05).
export const desactivarCategoria = async (slug: string): Promise<Record<string, unknown>> => {
	const filas = await orm()
		.update(categorias)
		.set({ active: false })
		.where(eq(categorias.slug, slug.trim().toLowerCase()))
		.returning({ slug: categorias.slug, active: categorias.active });
	if (!filas[0]) throw new HTTPException(404, { message: 'No encontrado' });
	return filas[0] as Record<string, unknown>;
}

export const ACCIONES_MOD = [
	'descartar',
	'ocultar',
	'restaurar',
	'advertir',
	'suspender',
	'baja'
] as const;

export type AccionMod = (typeof ACCIONES_MOD)[number];

export const esAccionMod = (a: unknown): a is AccionMod => {
	return typeof a === 'string' && (ACCIONES_MOD as readonly string[]).includes(a);
}

// Dueño del objeto: a quién afecta la acción (posta su autor, perfil el
// propio usuario, grupo su creador, mensaje su autor). Ausente es null.
const duenoDe = async (objetoTipo: ObjetoReporte, objetoId: string): Promise<string | null> => {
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
export const cola = async (): Promise<Record<string, unknown>[]> => {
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
export const actuar = async (
	adminId: string,
	ip: string,
	objetoTipo: ObjetoReporte,
	objetoId: string,
	accion: AccionMod,
	opts?: { motivo?: string; dias?: number }
): Promise<Record<string, unknown>> => {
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
	// MOD-03 CA-MOD-03-01: toda acción exige motivo (400 sin él).
	if (!motivo) throw new HTTPException(400, { message: 'Datos inválidos: el motivo es obligatorio' });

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
			const { notificar } = await import('../social/common.ts');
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
export const levantarSuspension = async (adminId: string, ip: string, userId: string): Promise<Record<string, unknown>> => {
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
export const suspensionVigente = (hasta: Date | string | null): Date | null => {
	if (!hasta) return null;
	const h = hasta instanceof Date ? hasta : new Date(hasta);
	if (Number.isNaN(h.getTime()) || h.getTime() <= Date.now()) return null;
	return h;
}