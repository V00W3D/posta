// TYPE: Functional
// ROLE: Lógica compartida de grupos: CRUD con parcela y membresías con permisos.
// RESPONSIBILITY: Crear/leer/editar/dar de baja grupos y gestionar membresías y visibles.
// MAIN OPERATION: crearGrupo/grupoPublico/editarGrupo/bajaGrupo + puedeActuarComo y transiciones.

import { and, eq, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../../db.ts';
import { grupoMiembros, grupos, parcelas, userAtributos, users } from '../../../schema.ts';
import { esUrlHttp, CUENTA_LIMITS, GRUPO_LIMITS } from 'posta-shared';
import { isGroupPrivate, normalizeGroupVisibility, validateGroupVisibility } from '../../visibility.ts';
import { asignarParcela, liberarParcela } from '../world/common.ts';
import type { Atributo } from '../world/common.ts';

// MED-01: la foto del grupo acepta URL externa o propia (/medios/<uuid>);
// las externas se siguen aceptando para no romper fotos existentes.
const fotoGrupoOk = (v: string): boolean => {
	return esUrlHttp(v.trim());
}

// Propósito: crear grupo + owner + parcela en una transacción; slug duplicado (case-insensitive) es 409.
// Si falla el insert, no queda grupo sin parcela ni parcela sin grupo.
export const crearGrupo = async (userId: string, input: { slug: string; nombre: string; bio?: string | null; foto_url?: string | null; tipo?: string; visibilidad?: string }): Promise<{ slug: string }> => {
	const slug = input.slug.trim().toLowerCase();
	// Interior del slug: el total es 3–30 con primer y último alfanuméricos.
	const interiorMin = GRUPO_LIMITS.slug.min - 2;
	const interiorMax = GRUPO_LIMITS.slug.max - 2;
	if (!new RegExp(`^[a-z0-9][a-z0-9_-]{${interiorMin},${interiorMax}}[a-z0-9]$`).test(slug)) throw new HTTPException(400, { message: 'Datos inválidos: slug: 3 a 30, minúsculas, números, - y _' });
	const nombre = (input.nombre ?? '').trim();
	if (!nombre || nombre.length > GRUPO_LIMITS.nombre.max) throw new HTTPException(400, { message: 'Datos inválidos: nombre: 1 a 80 caracteres' });
	if (input.bio != null && input.bio.length > CUENTA_LIMITS.bio.max) throw new HTTPException(400, { message: 'Datos inválidos: bio: hasta 280 caracteres' });
	if (input.foto_url != null && input.foto_url !== '' && !fotoGrupoOk(input.foto_url)) throw new HTTPException(400, { message: 'Datos inválidos: foto_url: URL http/https o propia hasta 500' });
	// UI-24: visibilidad inicial (por defecto publico; inválida es 400).
	
	if (input.visibilidad !== undefined) {
		try {
			validateGroupVisibility(input.visibilidad);
		} catch {
			throw new HTTPException(400, { message: 'Datos inválidos: visibilidad: publico o privado' });
		}
	}
	const db = orm();
	try {
		await db.transaction(async (t) => {
			const ins = await t.insert(grupos).values({ slug, nombre, bio: input.bio?.trim() ? input.bio.trim() : null, fotoUrl: input.foto_url?.trim() ? input.foto_url.trim() : null, tipo: (input.tipo ?? 'comunidad').trim() || 'comunidad', visibilidad: normalizeGroupVisibility(input.visibilidad), creadoPor: userId }).returning({ id: grupos.id });
			const gid = ins[0]!.id;
			await t.insert(grupoMiembros).values({ grupoId: gid, userId, rol: 'owner', estado: 'activo' });
			await asignarParcela(t, gid, 'grupo');
		});
	} catch (e) {
		const code = (e as { code?: string })?.code ?? (e as { cause?: { code?: string } })?.cause?.code;
		if (code === '23505') {
			// GRUP-01: 409 con sugerencia de slug libre (base + dígitos), como AUTH-01.
			let sugerencia = `${slug}${Math.floor(100 + Math.random() * 900)}`;
			for (let i = 0; i < 5; i++) {
				const libre = await db.select({ id: grupos.id }).from(grupos).where(sql`lower(${grupos.slug}) = lower(${sugerencia})`).limit(1);
				if (!libre[0]) break;
				sugerencia = `${slug}${Math.floor(1000 + Math.random() * 9000)}`;
			}
			throw new HTTPException(409, { message: 'El slug ya existe', cause: { sugerencia } });
		}
		throw e;
	}
	return { slug };
}

// Propósito: lectura pública del grupo con visibles y parcela. PRIV-01 no existe: sin filtro extra.
// Borrado o inexistente es 404 sin oráculo.
export const grupoPublico = async (slug: string) => {
	const db = orm();
	const g = await db.select().from(grupos).where(and(sql`lower(${grupos.slug}) = lower(${slug})`, eq(grupos.deleted, false))).limit(1);
	const row = g[0];
	if (!row) throw new HTTPException(404, { message: 'No encontrado' });
	const vis = await visiblesPorGrupo([row.id]);
	const par = await db.select({ x: parcelas.x, y: parcelas.y }).from(parcelas).where(and(eq(parcelas.ocupanteTipo, 'grupo'), eq(parcelas.ocupanteId, row.id), eq(parcelas.estado, 'ocupada'))).limit(1);
	return { id: row.id, slug: row.slug, nombre: row.nombre, bio: row.bio ?? null, foto_url: row.fotoUrl ?? null, tipo: row.tipo, visibilidad: row.visibilidad, plot: par[0] ? { x: par[0].x, y: par[0].y } : null, atributos: (vis.get(row.id) ?? []).map((a) => ({ clave: a.clave, valor: a.valor })) };
}

// Propósito: decidir si un usuario puede editar (owner o admin del grupo, o admin del sitio).
// Delega en puedeActuarComo (GRUP-02): un solo chequeo para editar, gestionar y publicar.
export const puedeEditarGrupo = async (userId: string, grupoId: string, esAdmin: boolean): Promise<boolean> => {
	
	return puedeActuarComo(userId, grupoId, 'editar', esAdmin);
}

export const grupoIdPorSlug = async (slug: string): Promise<string | null> => {
	const g = await orm().select({ id: grupos.id }).from(grupos).where(and(sql`lower(${grupos.slug}) = lower(${slug})`, eq(grupos.deleted, false))).limit(1);
	return g[0]?.id ?? null;
}

// Propósito: editar nombre/bio/foto/visibilidad de un grupo vigente. Inexistente o borrado es 404.
export const editarGrupo = async (grupoId: string, input: { nombre?: string; bio?: string | null; foto_url?: string | null; visibilidad?: string }): Promise<void> => {
	const set: Record<string, unknown> = { updatedAt: sql`now()` };
	if (input.nombre !== undefined) { const n = input.nombre.trim(); if (!n || n.length > GRUPO_LIMITS.nombre.max) throw new HTTPException(400, { message: 'Datos inválidos: nombre: 1 a 80 caracteres' }); set['nombre'] = n; }
	if (input.bio !== undefined) { if (input.bio != null && input.bio.length > CUENTA_LIMITS.bio.max) throw new HTTPException(400, { message: 'Datos inválidos: bio: hasta 280 caracteres' }); set['bio'] = input.bio?.trim() ? input.bio.trim() : null; }
	if (input.foto_url !== undefined) { if (input.foto_url != null && input.foto_url !== '' && !fotoGrupoOk(input.foto_url)) throw new HTTPException(400, { message: 'Datos inválidos: foto_url: URL http/https o propia hasta 500' }); set['fotoUrl'] = input.foto_url?.trim() ? input.foto_url.trim() : null; }
	if (input.visibilidad !== undefined) {
		
		try {
			set['visibilidad'] = validateGroupVisibility(input.visibilidad);
		} catch {
			throw new HTTPException(400, { message: 'Datos inválidos: visibilidad: publico o privado' });
		}
	}
	await orm().update(grupos).set(set).where(and(eq(grupos.id, grupoId), eq(grupos.deleted, false)));
}

// Propósito: baja lógica del grupo: marca deleted y reserva la parcela (liberarParcela la
// pasa a 'reservada', no la borra). Las postas del grupo se ocultan por filtro: vigente() y
// postaDetallePorId excluyen postas cuyo grupo está borrado (GRUP-03).
export const bajaGrupo = async (grupoId: string): Promise<void> => {
	const db = orm();
	await db.transaction(async (t) => {
		await t.update(grupos).set({ deleted: true, deletedAt: sql`now()` }).where(eq(grupos.id, grupoId));
		await liberarParcela(t, grupoId, 'grupo');
	});
}

export type RolGrupo = 'owner' | 'admin' | 'miembro';
export type EstadoMiembro = 'activo' | 'invitado' | 'solicitud';

// Propósito: único chequeo de permiso del grupo. El admin del sitio puede todo;
// el miembro activo puede publicar si es owner/admin (GRUP-03 lo usa), y solo
// owner/admin gestiona miembros. Sin fila activa, nada.
export const puedeActuarComo = async (
	userId: string,
	grupoId: string,
	accion: 'editar' | 'gestionar' | 'publicar',
	esAdmin = false
): Promise<boolean> => {
	if (esAdmin) return true;
	const m = await orm()
		.select({ rol: grupoMiembros.rol })
		.from(grupoMiembros)
		.where(
			and(
				eq(grupoMiembros.grupoId, grupoId),
				eq(grupoMiembros.userId, userId),
				eq(grupoMiembros.estado, 'activo')
			)
		)
		.limit(1);
	const rol = m[0]?.rol;
	if (!rol) return false;
	if (accion === 'gestionar' || accion === 'editar' || accion === 'publicar')
		return rol === 'owner' || rol === 'admin';
	return false;
}

// Propósito: exigir grupo vigente o 404 sin oráculo.
export const grupoVigenteId = async (slug: string): Promise<string> => {
	const g = await orm()
		.select({ id: grupos.id })
		.from(grupos)
		.where(and(sql`lower(${grupos.slug}) = lower(${slug})`, eq(grupos.deleted, false)))
		.limit(1);
	if (!g[0]) throw new HTTPException(404, { message: 'No encontrado' });
	return g[0].id;
}

const filaDe = async (grupoId: string, userId: string) => {
	const f = await orm()
		.select()
		.from(grupoMiembros)
		.where(and(eq(grupoMiembros.grupoId, grupoId), eq(grupoMiembros.userId, userId)))
		.limit(1);
	return f[0] ?? null;
}

const contarOwners = async (grupoId: string): Promise<number> => {
	const r = await orm()
		.select({ n: sql<number>`count(*)` })
		.from(grupoMiembros)
		.where(
			and(
				eq(grupoMiembros.grupoId, grupoId),
				eq(grupoMiembros.rol, 'owner'),
				eq(grupoMiembros.estado, 'activo')
			)
		);
	return Number(r[0]?.n ?? 0);
}

const idPorUsername = async (username: string): Promise<string> => {
	const u = await orm()
		.select({ id: users.id })
		.from(users)
		.where(and(sql`lower(${users.username}) = lower(${username})`, eq(users.deleted, false)))
		.limit(1);
	if (!u[0]) throw new HTTPException(404, { message: 'No encontrado' });
	return u[0].id;
}

// Propósito: pedir entrar; crea fila en estado solicitud. Repetir es 409.
// GRUP-04: unirse según visibilidad — público entra directo (activo),
// privado queda en solicitud. Miembro activo que repite: 200 idempotente ('ya').
export const unirseGrupo = async (grupoId: string, userId: string, visibilidad: string): Promise<{ estado: string; ya: boolean }> => {
	const f = await filaDe(grupoId, userId);
	if (f) {
		if (f.estado === 'activo') return { estado: 'activo', ya: true };
		throw new HTTPException(409, { message: 'Ya tenés un vínculo con este grupo' });
	}
	const estado = isGroupPrivate(visibilidad) ? 'solicitud' : 'activo';
	await orm().insert(grupoMiembros).values({ grupoId, userId, rol: 'miembro', estado });
	return { estado, ya: false };
}

// Propósito: pedir entrar; crea fila en estado solicitud. Repetir es 409.
// Bloqueo con la gestión (owner/admin) → 404 sin oráculo: nadie enumera grupos.
export const solicitarEntrar = async (grupoId: string, userId: string): Promise<void> => {
	if (await filaDe(grupoId, userId)) throw new HTTPException(409, { message: 'Ya tenés un vínculo con este grupo' });
	const { bloqueadoEntre } = await import('../social/common.ts');
	const gestores = await orm()
		.select({ userId: grupoMiembros.userId })
		.from(grupoMiembros)
		.where(and(eq(grupoMiembros.grupoId, grupoId), eq(grupoMiembros.estado, 'activo'), sql`rol IN ('owner','admin')`));
	for (const g of gestores) {
		if (await bloqueadoEntre(g.userId, userId)) throw new HTTPException(404, { message: 'No encontrado' });
	}
	await orm().insert(grupoMiembros).values({ grupoId, userId, rol: 'miembro', estado: 'solicitud' });
}

// Propósito: un admin/owner invita por username; crea fila en estado invitado. Repetir es 409.
// GRUP-05: bloqueo entre quien invita y el invitado → 404 sin oráculo (EX-02);
// el aviso (notificacion invitacion_grupo) lo envía la ruta tras crear la fila.
export const invitarMiembro = async (grupoId: string, username: string, inviterId?: string): Promise<void> => {
	const uid = await idPorUsername(username);
	if (inviterId && inviterId !== uid) {
		const { bloqueadoEntre } = await import('../social/common.ts');
		if (await bloqueadoEntre(inviterId, uid)) throw new HTTPException(404, { message: 'No encontrado' });
	}
	if (await filaDe(grupoId, uid)) throw new HTTPException(409, { message: 'Ya tiene un vínculo con este grupo' });
	await orm().insert(grupoMiembros).values({ grupoId, userId: uid, rol: 'miembro', estado: 'invitado' });
}

// Propósito: aceptar un vínculo pendiente y activarlo como miembro.
// El admin acepta solicitudes (username) o invitaciones; el invitado acepta la propia (sin username).
export const aceptarMiembro = async (grupoId: string, actorId: string, username: string | undefined, esGestor: boolean): Promise<void> => {
	const uid = username ? await idPorUsername(username) : actorId;
	if (username && !esGestor) throw new HTTPException(403, { message: 'Prohibido' });
	const f = await filaDe(grupoId, uid);
	if (!f) throw new HTTPException(404, { message: 'No encontrado' });
	if (f.estado === 'activo') throw new HTTPException(409, { message: 'Ya es miembro' });
	if (!username && f.estado !== 'invitado') throw new HTTPException(403, { message: 'Prohibido' });
	if (username && esGestor && f.estado !== 'solicitud' && f.estado !== 'invitado')
		throw new HTTPException(409, { message: 'Ya es miembro' });
	await orm()
		.update(grupoMiembros)
		.set({ estado: 'activo', updatedAt: sql`now()` })
		.where(and(eq(grupoMiembros.grupoId, grupoId), eq(grupoMiembros.userId, uid)));
}

// Propósito: rechazar (borrar) un vínculo pendiente. El admin rechaza cualquiera;
// el aludido rechaza el propio. Activo no se rechaza: se quita o se sale.
export const rechazarMiembro = async (grupoId: string, actorId: string, username: string | undefined, esGestor: boolean): Promise<void> => {
	const uid = username ? await idPorUsername(username) : actorId;
	if (username && !esGestor) throw new HTTPException(403, { message: 'Prohibido' });
	const f = await filaDe(grupoId, uid);
	if (!f) throw new HTTPException(404, { message: 'No encontrado' });
	if (f.estado === 'activo') throw new HTTPException(409, { message: 'Es miembro activo' });
	await orm()
		.delete(grupoMiembros)
		.where(and(eq(grupoMiembros.grupoId, grupoId), eq(grupoMiembros.userId, uid)));
}

// Propósito: salir del grupo. El último owner activo no puede: transfiere antes (409).
export const salirGrupo = async (grupoId: string, userId: string): Promise<void> => {
	const f = await filaDe(grupoId, userId);
	if (!f || f.estado !== 'activo') throw new HTTPException(404, { message: 'No encontrado' });
	if (f.rol === 'owner' && (await contarOwners(grupoId)) <= 1)
		throw new HTTPException(409, { message: 'Sos el único dueño: transferí antes de salir' });
	await orm()
		.delete(grupoMiembros)
		.where(and(eq(grupoMiembros.grupoId, grupoId), eq(grupoMiembros.userId, userId)));
}

// Propósito: quitar a un miembro activo (gestores). Al último owner no se lo quita (409).
export const quitarMiembro = async (grupoId: string, username: string): Promise<void> => {
	const uid = await idPorUsername(username);
	const f = await filaDe(grupoId, uid);
	if (!f || f.estado !== 'activo') throw new HTTPException(404, { message: 'No encontrado' });
	if (f.rol === 'owner' && (await contarOwners(grupoId)) <= 1)
		throw new HTTPException(409, { message: 'No se puede quitar al único dueño' });
	await orm()
		.delete(grupoMiembros)
		.where(and(eq(grupoMiembros.grupoId, grupoId), eq(grupoMiembros.userId, uid)));
}

// Propósito: cambiar rol de un miembro activo (gestores). Dar owner solo lo hace un owner.
export const cambiarRol = async (grupoId: string, actorId: string, username: string, rol: RolGrupo, actorEsOwner: boolean): Promise<void> => {
	if (rol === 'owner' && !actorEsOwner) throw new HTTPException(403, { message: 'Prohibido' });
	const uid = await idPorUsername(username);
	const f = await filaDe(grupoId, uid);
	if (!f || f.estado !== 'activo') throw new HTTPException(404, { message: 'No encontrado' });
	if (f.rol === 'owner' && rol !== 'owner' && (await contarOwners(grupoId)) <= 1)
		throw new HTTPException(409, { message: 'El grupo necesita un dueño' });
	await orm()
		.update(grupoMiembros)
		.set({ rol, updatedAt: sql`now()` })
		.where(and(eq(grupoMiembros.grupoId, grupoId), eq(grupoMiembros.userId, uid)));
}

// Propósito: el dueño pasa la propiedad a un miembro activo y queda admin.
// Si no es el único dueño igual funciona: el actor deja de ser owner.
export const transferirGrupo = async (grupoId: string, actorId: string, username: string): Promise<void> => {
	const uid = await idPorUsername(username);
	if (uid === actorId) throw new HTTPException(409, { message: 'Ya sos el dueño' });
	const f = await filaDe(grupoId, uid);
	if (!f || f.estado !== 'activo') throw new HTTPException(404, { message: 'No encontrado' });
	const db = orm();
	await db.transaction(async (t) => {
		await t
			.update(grupoMiembros)
			.set({ rol: 'owner', updatedAt: sql`now()` })
			.where(and(eq(grupoMiembros.grupoId, grupoId), eq(grupoMiembros.userId, uid)));
		await t
			.update(grupoMiembros)
			.set({ rol: 'admin', updatedAt: sql`now()` })
			.where(and(eq(grupoMiembros.grupoId, grupoId), eq(grupoMiembros.userId, actorId)));
	});
}

// Propósito: listar miembros para los gestores; el estado propio lo ve cada uno por /mimbresia.
export const listarMiembros = async (grupoId: string) => {
	return orm()
		.select({ username: users.username, rol: grupoMiembros.rol, estado: grupoMiembros.estado })
		.from(grupoMiembros)
		.innerJoin(users, eq(users.id, grupoMiembros.userId))
		.where(eq(grupoMiembros.grupoId, grupoId));
}

// Propósito: estado del vínculo propio (o null) para pintar unirse/salir/gestionar.
export const miMembresia = async (grupoId: string, userId: string) => {
	const f = await filaDe(grupoId, userId);
	return f ? { rol: f.rol, estado: f.estado } : null;
}

// Propósito: misma tabla que usuarios (PERF-03) con owner_tipo='grupo'; sin tablas paralelas.
export const visiblesPorGrupo = async (grupoIds: string[]): Promise<Map<string, Atributo[]>> => {
	const por = new Map<string, Atributo[]>();
	if (grupoIds.length === 0) return por;
	const filas = await orm()
		.select({ ownerId: userAtributos.ownerId, clave: userAtributos.clave, valor: userAtributos.valor })
		.from(userAtributos)
		.where(and(eq(userAtributos.ownerTipo, 'grupo'), eq(userAtributos.visible, true), sql`${userAtributos.ownerId} IN (${sql.join(grupoIds.map((id) => sql`${id}::uuid`), sql`, `)})`))
		.orderBy(userAtributos.clave);
	for (const f of filas) {
		if (!f.ownerId) continue;
		const l = por.get(f.ownerId) ?? [];
		l.push({ clave: f.clave, valor: f.valor, visible: true });
		por.set(f.ownerId, l);
	}
	return por;
}
