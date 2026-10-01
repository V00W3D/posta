// TYPE: Functional
// ROLE: Grupos con caja propia: crear, ver, editar y baja lógica.
// RESPONSIBILITY: CRUD mínimo de grupos con parcela y miembro owner en transacción.
// MAIN OPERATION: crearGrupo asigna grupo+owner+parcela; grupoPublico lee; editarGrupo y bajaGrupo mutan con permiso.

import { and, eq, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../config/pgsql.ts';
import { grupoMiembros, grupos, parcelas } from '../../schema.ts';
import { asignarParcela, liberarParcela } from '../world/parcelas.ts';
import { visiblesPorGrupo } from './atributos-grupo.ts';
import { esUrlHttp, CUENTA_LIMITS, GRUPO_LIMITS } from 'posta-shared';

// MED-01: la foto del grupo acepta URL externa o propia (/medios/<uuid>);
// las externas se siguen aceptando para no romper fotos existentes.
function fotoGrupoOk(v: string): boolean {
	return esUrlHttp(v.trim());
}

// Propósito: crear grupo + owner + parcela en una transacción; slug duplicado (case-insensitive) es 409.
// Si falla el insert, no queda grupo sin parcela ni parcela sin grupo.
export async function crearGrupo(userId: string, input: { slug: string; nombre: string; bio?: string | null; foto_url?: string | null; tipo?: string; visibilidad?: string }): Promise<{ slug: string }> {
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
	const { normalizarVisibilidadGrupo, validarVisibilidadGrupo } = await import('../privacidad/visibilidad.ts');
	if (input.visibilidad !== undefined) {
		try {
			validarVisibilidadGrupo(input.visibilidad);
		} catch {
			throw new HTTPException(400, { message: 'Datos inválidos: visibilidad: publico o privado' });
		}
	}
	const db = orm();
	try {
		await db.transaction(async (t) => {
			const ins = await t.insert(grupos).values({ slug, nombre, bio: input.bio?.trim() ? input.bio.trim() : null, fotoUrl: input.foto_url?.trim() ? input.foto_url.trim() : null, tipo: (input.tipo ?? 'comunidad').trim() || 'comunidad', visibilidad: normalizarVisibilidadGrupo(input.visibilidad), creadoPor: userId }).returning({ id: grupos.id });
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
export async function grupoPublico(slug: string) {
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
export async function puedeEditarGrupo(userId: string, grupoId: string, esAdmin: boolean): Promise<boolean> {
	const { puedeActuarComo } = await import('./miembros.ts');
	return puedeActuarComo(userId, grupoId, 'editar', esAdmin);
}

export async function grupoIdPorSlug(slug: string): Promise<string | null> {
	const g = await orm().select({ id: grupos.id }).from(grupos).where(and(sql`lower(${grupos.slug}) = lower(${slug})`, eq(grupos.deleted, false))).limit(1);
	return g[0]?.id ?? null;
}

// Propósito: editar nombre/bio/foto/visibilidad de un grupo vigente. Inexistente o borrado es 404.
export async function editarGrupo(grupoId: string, input: { nombre?: string; bio?: string | null; foto_url?: string | null; visibilidad?: string }): Promise<void> {
	const set: Record<string, unknown> = { updatedAt: sql`now()` };
	if (input.nombre !== undefined) { const n = input.nombre.trim(); if (!n || n.length > GRUPO_LIMITS.nombre.max) throw new HTTPException(400, { message: 'Datos inválidos: nombre: 1 a 80 caracteres' }); set['nombre'] = n; }
	if (input.bio !== undefined) { if (input.bio != null && input.bio.length > CUENTA_LIMITS.bio.max) throw new HTTPException(400, { message: 'Datos inválidos: bio: hasta 280 caracteres' }); set['bio'] = input.bio?.trim() ? input.bio.trim() : null; }
	if (input.foto_url !== undefined) { if (input.foto_url != null && input.foto_url !== '' && !fotoGrupoOk(input.foto_url)) throw new HTTPException(400, { message: 'Datos inválidos: foto_url: URL http/https o propia hasta 500' }); set['fotoUrl'] = input.foto_url?.trim() ? input.foto_url.trim() : null; }
	if (input.visibilidad !== undefined) {
		const { validarVisibilidadGrupo } = await import('../privacidad/visibilidad.ts');
		try {
			set['visibilidad'] = validarVisibilidadGrupo(input.visibilidad);
		} catch {
			throw new HTTPException(400, { message: 'Datos inválidos: visibilidad: publico o privado' });
		}
	}
	await orm().update(grupos).set(set).where(and(eq(grupos.id, grupoId), eq(grupos.deleted, false)));
}

// Propósito: baja lógica del grupo: marca deleted y reserva la parcela (liberarParcela la
// pasa a 'reservada', no la borra). Las postas del grupo se ocultan por filtro: vigente() y
// postaDetallePorId excluyen postas cuyo grupo está borrado (GRUP-03).
export async function bajaGrupo(grupoId: string): Promise<void> {
	const db = orm();
	await db.transaction(async (t) => {
		await t.update(grupos).set({ deleted: true, deletedAt: sql`now()` }).where(eq(grupos.id, grupoId));
		await liberarParcela(t, grupoId, 'grupo');
	});
}
