// TYPE: Functional
// ROLE: Parcelas de la ciudad persistentes + consultas.
// RESPONSIBILITY: Leer la ciudad desde la tabla parcelas y listar con conteo de postas.
// MAIN OPERATION: ciudad lista ocupantes con su parcela persistente; plotDe solo backfill.

import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../config/pgsql.ts';
import { grupos, grupoMiembros, parcelas, postas, roles, userNames, users } from '../../schema.ts';
import { vigente } from '../postas/services/store.ts';
import { visiblesPorUsuario, type Atributo } from './atributos.ts';
import { visiblesPorGrupo } from '../grupos/atributos-grupo.ts';

// Ancho histórico de la grilla (solo backfill de la migración 0003; ya no es
// fuente de verdad: la ciudad se lee de la tabla parcelas, sin ancho fijo).
export const COLUMNAS_CIUDAD = 32;

// Deriva el plot determinista de un índice (puro, sin colisiones: cada índice da un par único).
export function plotDe(indice: number): { x: number; y: number } {
	const i = Math.max(0, Math.floor(indice));
	return { x: i % COLUMNAS_CIUDAD, y: Math.floor(i / COLUMNAS_CIUDAD) };
}

export interface Parcela {
	username: string;
	foto_url: string | null;
	bio: string | null;
	tipo_cuenta: string;
	tipo: 'usuario' | 'grupo';
	slug: string | null;
	nombre: string | null;
	plot: { x: number; y: number };
	n_postas: number;
	atributos: Array<{ clave: string; valor: string }>;
}

export interface PerfilPublico {
	user_id: string;
	username: string;
	nombre: string | null;
	foto_url: string | null;
	bio: string | null;
	tipo_cuenta: string;
	alta: string | null;
	email_verificado: boolean;
	telefono_verificado: boolean;
	atributos: Array<{ clave: string; valor: string }>;
	n_seguidores?: number;
	n_seguidos?: number;
}

// Propósito: única fuente del perfil público (perfil, tarjeta del mapa y
// listado la usan). Busca case-insensitive, excluye borradas y jamás expone
// email/teléfono/sexo/ocultos. SOC-02: bloqueadoEntre → 404 sin oráculo.
// PRIV-01: perfil no visible → 200 con candado ({privado:true}, sin foto/bio/atributos).
export async function perfilPublicoDe(username: string, visorId: string | null = null): Promise<PerfilPublico & { privado?: boolean }> {
	const db = orm();
	const u = await db
		.select({
			id: users.id,
			username: users.username,
			fotoUrl: users.fotoUrl,
			bio: users.bio,
			tipoCuenta: users.tipoCuenta,
			vemail: users.vemail,
			vphone: users.vphone,
			visibilidad: users.visibilidad,
			createdAt: users.createdAt
		})
		.from(users)
		.where(sql`lower(${users.username}) = lower(${username}) AND ${users.deleted} = false`)
		.limit(1);
	const row = u[0];
	if (!row) throw new HTTPException(404, { message: 'No encontrado' });
	if (visorId && visorId !== row.id) {
		const { bloqueadoEntre } = await import('../social/vinculos.ts');
		if (await bloqueadoEntre(visorId, row.id)) throw new HTTPException(404, { message: 'No encontrado' });
	}
	const { perfilVisiblePara } = await import('../../api/visibility.ts');
	if (!(await perfilVisiblePara(visorId, { id: row.id, visibilidad: (row as unknown as Record<string, string>).visibilidad ?? 'publico' }))) {
		return {
			user_id: row.id, username: row.username, nombre: null, foto_url: null, bio: null, tipo_cuenta: row.tipoCuenta ?? 'persona',
			alta: null, email_verificado: false, telefono_verificado: false, atributos: [], privado: true,
			n_seguidores: 0, n_seguidos: 0
		};
	}
	const visibles = await visiblesPorUsuario([row.id]);
	const { contarRed } = await import('../social/vinculos.ts');
	const cont = await contarRed(username, visorId).catch(() => ({ seguidores: 0, seguidos: 0 }));
	const nomFilas = await db.select().from(userNames).where(eq(userNames.userId, row.id));
	const first = nomFilas.filter((f) => f.kind === 'first').sort((a, b) => a.position - b.position).map((f) => f.name)[0] ?? '';
	const middles = nomFilas.filter((f) => f.kind === 'additional').sort((a, b) => a.position - b.position).map((f) => f.name);
	const lasts = nomFilas.filter((f) => f.kind === 'last').sort((a, b) => a.position - b.position).map((f) => f.name);
	const nombre = [first, ...middles, ...lasts].filter(Boolean).join(' ') || null;
	return {
		user_id: row.id,
		username: row.username,
		nombre,
		foto_url: row.fotoUrl ?? null,
		bio: row.bio ?? null,
		tipo_cuenta: row.tipoCuenta ?? 'persona',
		alta: row.createdAt ? (row.createdAt as Date).toISOString() : null,
		email_verificado: row.vemail != null,
		telefono_verificado: row.vphone != null,
		atributos: (visibles.get(row.id) ?? []).map((a) => ({ clave: a.clave, valor: a.valor })),
		n_seguidores: cont.seguidores,
		n_seguidos: cont.seguidos
	};
}

// Ciudad desde parcelas persistentes: nadie se mueve ante altas/bajas ajenas.
// Reusa la proyección pública (foto, bio, visibles) sin copiar el select.
// PRIV-01 inexistente: sin filtro extra de visibilidad (comentario, no rama).
// GRUP-04: usuarios y grupos conviven como ocupantes; cada fila trae su tipo.
// SOC-02: visorId opcional filtra ocupantes bloqueados en cualquier sentido (la caja sigue existiendo, pero el bloqueado no la abre ni la encuentra).
export async function ciudad(q?: string, visorId: string | null = null): Promise<Parcela[]> {
	const filas = await filasCiudad(undefined, q);
	return proyectarCiudad(await filtrarBloqueados(filas, visorId), visorId);
}

async function filtrarBloqueados(filas: FilaCiudad[], visorId: string | null): Promise<FilaCiudad[]> {
	if (!visorId || filas.length === 0) return filas;
	const { bloqueadosCon } = await import('../social/vinculos.ts');
	const b = await bloqueadosCon(visorId);
	if (b.size === 0) return filas;
	return filas.filter((f) => !b.has(f.id));
}

// Área máxima del rectángulo visible (MAPA-02): 400 celdas.
export const MAPA_RECT_MAX_AREA = 400;

interface FilaCiudad {
	tipo: 'usuario' | 'grupo';
	username: string;
	fotoUrl: string | null;
	bio: string | null;
	tipoCuenta: string | null;
	slug: string | null;
	nombre: string | null;
	id: string;
	x: number;
	y: number;
	visibilidad: string | null;
}

interface FiltroCiudad {
	rect?: { x0: number; y0: number; x1: number; y1: number };
	q?: string;
	// Subconjunto de usuarios (sugerencias): evita escanear la ciudad entera.
	ids?: string[];
}

// Propósito: una sola lectura de ocupantes por tipo (usuarios vivos +
// grupos vigentes) sobre la misma tabla parcelas. Si falla un lado, falla
// todo (sin ciudad a medias). El texto q filtra por nombre (ilike).
async function filasCiudad(
	f?: { x0: number; y0: number; x1: number; y1: number },
	q?: string,
	ids?: string[]
): Promise<FilaCiudad[]> {
	const filtro: FiltroCiudad = {};
	if (f) filtro.rect = f;
	if (ids) filtro.ids = ids;
	const t = (q ?? '').trim().toLowerCase();
	if (t) filtro.q = t;
	const condsRect = (alias: typeof parcelas) => {
		const c = [];
		if (filtro.rect) {
			const f2 = filtro.rect;
			c.push(sql`${alias.x} BETWEEN ${f2.x0} AND ${f2.x1}`);
			c.push(sql`${alias.y} BETWEEN ${f2.y0} AND ${f2.y1}`);
		}
		return c;
	};
	const baseU = orm()
		.select({
			username: users.username,
			fotoUrl: users.fotoUrl,
			bio: users.bio,
			tipoCuenta: users.tipoCuenta,
			id: users.id,
			visibilidad: users.visibilidad,
			x: parcelas.x,
			y: parcelas.y
		})
		.from(parcelas)
		.innerJoin(users, and(eq(users.id, parcelas.ocupanteId), eq(parcelas.ocupanteTipo, 'usuario')));
	const condsU = [eq(users.deleted, false), eq(parcelas.estado, 'ocupada'), ...condsRect(parcelas)];
	if (filtro.q) condsU.push(sql`lower(${users.username}) LIKE ${'%' + filtro.q + '%'}`);
	if (filtro.ids) condsU.push(filtro.ids.length === 0 ? sql`false` : inArray(users.id, filtro.ids));
	const us = await baseU.where(and(...condsU)).orderBy(asc(parcelas.y), asc(parcelas.x));
	const baseG = orm()
		.select({
			slug: grupos.slug,
			nombre: grupos.nombre,
			fotoUrl: grupos.fotoUrl,
			bio: grupos.bio,
			id: grupos.id,
			visibilidad: grupos.visibilidad,
			x: parcelas.x,
			y: parcelas.y
		})
		.from(parcelas)
		.innerJoin(grupos, and(eq(grupos.id, parcelas.ocupanteId), eq(parcelas.ocupanteTipo, 'grupo')));
	const condsG = [eq(grupos.deleted, false), eq(parcelas.estado, 'ocupada'), ...condsRect(parcelas)];
	// Con subconjunto de usuarios no hay grupos que traer (las sugerencias son de cuentas).
	if (filtro.ids) condsG.push(sql`false`);
	if (filtro.q)
		condsG.push(sql`(lower(${grupos.slug}) LIKE ${'%' + filtro.q + '%'} OR lower(${grupos.nombre}) LIKE ${'%' + filtro.q + '%'})`);
	const gs = await baseG.where(and(...condsG)).orderBy(asc(parcelas.y), asc(parcelas.x));
	const filas: FilaCiudad[] = [
		...us.map((r) => ({ tipo: 'usuario' as const, username: r.username, fotoUrl: r.fotoUrl, bio: r.bio, tipoCuenta: r.tipoCuenta, slug: null, nombre: null, id: r.id, x: r.x, y: r.y, visibilidad: (r as unknown as Record<string, string | null>).visibilidad ?? 'publico' })),
		...gs.map((r) => ({ tipo: 'grupo' as const, username: r.slug, fotoUrl: r.fotoUrl, bio: r.bio, tipoCuenta: 'grupo', slug: r.slug, nombre: r.nombre, id: r.id, x: r.x, y: r.y, visibilidad: (r as unknown as Record<string, string | null>).visibilidad ?? 'publico' }))
	];
	filas.sort((a, b) => a.y - b.y || a.x - b.x);
	return filas;
}

// n_postas con vigencia del feed (no borrada, no resuelta, no vencida) y
// acotado a los autores devueltos: el tiempo depende del rectángulo, no del total.
// PRIV-01: cuenta solo lo que el visor puede ver (publica + propia +
// seguidores/cercanos/miembro según vínculos; admin todo).
// GRUP-03: la posta de grupo cuenta en la caja del grupo (por grupo_id), no en la del autor.
async function conteosDe(ids: string[], visorId: string | null = null): Promise<Map<string, number>> {
	const por = new Map<string, number>();
	if (ids.length === 0) return por;
	const { visiblePara } = await import('../../api/visibility.ts');
	const vis = visiblePara(visorId);
	const inSql = sql.join(ids.map((id) => sql`${id}::uuid`), sql`, `);
	const porAutor = await orm()
		.select({ clave: postas.authorId, n: sql<string>`COUNT(*)`.as('n') })
		.from(postas)
		.innerJoin(users, eq(users.id, postas.authorId))
		.leftJoin(grupos, eq(grupos.id, postas.grupoId))
		.where(and(vigente(), vis, sql`${postas.authorId} IN (${inSql})`, isNull(postas.grupoId)))
		.groupBy(postas.authorId);
	for (const c of porAutor) por.set(c.clave, (por.get(c.clave) ?? 0) + Number(c.n));
	const porGrupo = await orm()
		.select({ clave: postas.grupoId, n: sql<string>`COUNT(*)`.as('n') })
		.from(postas)
		.innerJoin(users, eq(users.id, postas.authorId))
		.leftJoin(grupos, eq(grupos.id, postas.grupoId))
		.where(and(vigente(), vis, sql`${postas.grupoId} IN (${inSql})`))
		.groupBy(postas.grupoId);
	for (const c of porGrupo) if (c.clave) por.set(c.clave, (por.get(c.clave) ?? 0) + Number(c.n));
	return por;
}

async function proyectarCiudad(filas: FilaCiudad[], visorId: string | null = null): Promise<Parcela[]> {
	const porAutor = await conteosDe(filas.map((f) => f.id), visorId);
	// PRIV-02: la caja respeta mostrar_foto/mostrar_bio (filtra lo que el dueño oculta).
	let ajm = new Map<string, { mostrar_foto: boolean; mostrar_bio: boolean }>();
	try {
		const { leerAjustesDe } = await import('../../api/modules/auth/settings.ts');
		const todos = await leerAjustesDe(filas.filter((f) => f.tipo === 'usuario').map((f) => f.id));
		for (const [id, a] of todos) ajm.set(id, a);
	} catch { /* defaults = mostrar */ }
	const idsU = filas.filter((f) => f.tipo === 'usuario').map((f) => f.id);
	const idsG = filas.filter((f) => f.tipo === 'grupo').map((f) => f.id);
	const [visU, visG] = await Promise.all([visiblesPorUsuario(idsU), visiblesPorGrupo(idsG)]);
	const sinVisible = (a: Atributo): { clave: string; valor: string } => ({ clave: a.clave, valor: a.valor });
	// PRIV-02: caja privada → candado vía predicado único (sin comparar visibilidad acá).
	// MAPA-03: grupo privado → candado para no miembros (foto/bio/nombre/atributos ocultos).
	const { perfilVisiblePara, isGroupPrivate } = await import('../../api/visibility.ts');
	const candado = new Map<string, boolean>();
	for (const f of filas) {
		if (f.tipo !== 'usuario') continue;
		if (!(await perfilVisiblePara(visorId, { id: f.id, visibilidad: f.visibilidad ?? 'publico' }))) candado.set(f.id, true);
	}
	const gruposPriv = filas.filter((f) => f.tipo === 'grupo' && isGroupPrivate(f.visibilidad));
	if (gruposPriv.length > 0) {
		let esAdmin = false;
		let miembroDe = new Set<string>();
		if (visorId) {
			const adm = await orm().select({ nombre: roles.name }).from(users)
				.innerJoin(roles, eq(roles.id, users.roleId)).where(eq(users.id, visorId)).limit(1);
			esAdmin = adm[0]?.nombre === 'admin';
			if (!esAdmin) {
				const mem = await orm().select({ grupoId: grupoMiembros.grupoId }).from(grupoMiembros)
					.where(and(eq(grupoMiembros.userId, visorId), eq(grupoMiembros.estado, 'activo')));
				miembroDe = new Set(mem.map((m) => m.grupoId));
			}
		}
		for (const g of gruposPriv) if (!esAdmin && !miembroDe.has(g.id)) candado.set(g.id, true);
	}
	// MAPA-03: nombre visible de usuarios desde user_names (una sola lectura).
	const nombres = new Map<string, string>();
	if (idsU.length > 0) {
		const nom = await orm().select({ userId: userNames.userId, kind: userNames.kind, name: userNames.name, position: userNames.position })
			.from(userNames).where(sql`${userNames.userId} IN (${sql.join(idsU.map((id) => sql`${id}::uuid`), sql`, `)})`);
		const porU = new Map<string, Array<{ kind: string; name: string; position: number }>>();
		for (const n of nom) {
			const l = porU.get(n.userId) ?? [];
			l.push({ kind: n.kind, name: n.name, position: n.position });
			porU.set(n.userId, l);
		}
		for (const [id, partes] of porU) {
			const ord = (k: string) => partes.filter((p) => p.kind === k).sort((a, b) => a.position - b.position).map((p) => p.name);
			const nombre = [ord('first')[0] ?? '', ...ord('additional'), ...ord('last')].filter(Boolean).join(' ') || null;
			if (nombre) nombres.set(id, nombre);
		}
	}
	return filas.map((f) => {
		if (candado.get(f.id))
			return { username: f.username, foto_url: null, bio: null, tipo_cuenta: f.tipoCuenta ?? 'persona', tipo: f.tipo, slug: f.slug, nombre: null, plot: { x: f.x, y: f.y }, n_postas: 0, atributos: [], privado: true } as Parcela & { privado: boolean };
		const aj = ajm.get(f.id);
		return {
		username: f.username,
		foto_url: aj && !aj.mostrar_foto ? null : (f.fotoUrl ?? null),
		bio: aj && !aj.mostrar_bio ? null : (f.bio ?? null),
		tipo_cuenta: f.tipoCuenta ?? 'persona',
		tipo: f.tipo,
		slug: f.slug,
		nombre: f.tipo === 'grupo' ? f.nombre : (nombres.get(f.id) ?? null),
		plot: { x: f.x, y: f.y },
		n_postas: porAutor.get(f.id) ?? 0,
		atributos: ((f.tipo === 'grupo' ? visG.get(f.id) : visU.get(f.id)) ?? []).map(sinVisible)
	};
	});
}

// Rectángulo visible: normaliza orden (x0<=x1, y0<=y1); área > 400 → 400.
// q opcional filtra por nombre (username de usuario, slug/nombre de grupo).
// MAPA-07: vecinasDe devuelve las 8 celdas de alrededor (mismo esquema
// plots, PRIV-01 aplicado); respeta bordes y celdas libres (solo ocupadas).
export async function vecinasDe(x: number, y: number, visorId: string | null = null): Promise<Parcela[]> {
	const todas = await ciudadPorRectangulo(x - 1, y - 1, x + 1, y + 1, undefined, visorId);
	return todas.filter((p) => !(p.plot.x === x && p.plot.y === y));
}

// MAPA-07: sugerencias por atributos visibles (misma vive_en). Excluye
// bloqueados (cualquier sentido, vía ciudad), silenciados (cualquier
// sentido), fuera de búsqueda (aparece_en_busqueda=false)
// y la propia caja. Sin sesión o sin vive_en visible → lista vacía.
// PENDIENTE (decisión abierta MAPA-07): mudanza de parcela; no implementada.
// MAPA-13: CA-MAPA-13-01 excluye silenciadas además de bloqueadas.
export async function sugerenciasPara(visorId: string | null): Promise<Parcela[]> {
	if (!visorId) return [];
	const { visiblesPorUsuario } = await import('./atributos.ts');
	const mias = await visiblesPorUsuario([visorId]);
	const mia = (mias.get(visorId) ?? []).find((a) => a.clave === 'vive_en');
	if (!mia) return [];
	// Candidatos en SQL (mismo vive_en visible): sin escanear la ciudad entera.
	// Acotado a 500: la respuesta se recorta a 12 de todos modos.
	const { userAtributos } = await import('../../schema.ts');
	const match = await orm()
		.select({ userId: userAtributos.userId })
		.from(userAtributos)
		.where(and(eq(userAtributos.clave, 'vive_en'), eq(userAtributos.valor, mia.valor), eq(userAtributos.visible, true)))
		.limit(500);
	const ids = [...new Set(match.map((m) => m.userId))].filter((id) => id !== visorId);
	if (ids.length === 0) return [];
	const todas = await proyectarCiudad(await filtrarBloqueados(await filasCiudad(undefined, undefined, ids), visorId), visorId);
	const candidatas = todas.filter(
		(p) => p.tipo === 'usuario' && (p.atributos ?? []).some((a) => a.clave === 'vive_en' && a.valor === mia.valor)
	);
	// Excluye la propia caja (por username del visor) y fuera de búsqueda.
	const filasYo = await orm().select({ username: users.username }).from(users).where(eq(users.id, visorId as string)).limit(1);
	const yoNombre = (filasYo[0]?.username ?? '').toLowerCase();
	let fuera = new Set<string>();
	if (candidatas.length > 0) try {
		const { leerAjustesDe } = await import('../../api/modules/auth/settings.ts');
		const ids = await orm().select({ id: users.id, username: users.username }).from(users)
			.where(sql`lower(${users.username}) IN (${sql.join(candidatas.map((p) => sql`lower(${p.username})`), sql`, `)})`);
		const porNombre = new Map(ids.map((r) => [r.username.toLowerCase(), r.id]));
		const ajm = await leerAjustesDe([...porNombre.values()]);
		const nombreDeId = new Map([...porNombre.entries()].map(([n, id]) => [id, n]));
		for (const [id, a] of ajm) if (!a.aparece_en_busqueda && nombreDeId.get(id)) fuera.add(nombreDeId.get(id)!);
	} catch { /* sin ajustes = aparece */ }
	// MAPA-13: excluye también silenciados en cualquier sentido.
	let sil = new Set<string>();
	if (candidatas.length > 0) try {
		const { vinculos: vinc } = await import('../../schema.ts');
		const { silenciadosDe } = await import('../social/vinculos.ts');
		const rev = await orm().select({ origenId: vinc.origenId })
			.from(vinc)
			.where(and(eq(vinc.destinoId, visorId as string), eq(vinc.tipo, 'silencio')))
			.limit(5000);
		sil = await silenciadosDe(visorId as string);
		for (const r of rev) sil.add(r.origenId);
	} catch { /* sin vínculos = nada que excluir */ }
	// Mapea usernames candidatos a ids para aplicar el filtro de silencio.
	let idPorNombre = new Map<string, string>();
	if (sil.size > 0) try {
		const filas = await orm().select({ id: users.id, username: users.username }).from(users)
			.where(sql`lower(${users.username}) IN (${sql.join(candidatas.map((p) => sql`lower(${p.username})`), sql`, `)})`);
		idPorNombre = new Map(filas.map((r) => [r.username.toLowerCase(), r.id]));
	} catch { /* sin mapeo = no se filtra por silencio */ }
	void fuera;
	return candidatas.filter((p) => p.username.toLowerCase() !== yoNombre && !fuera.has(p.username.toLowerCase()) && !sil.has(idPorNombre.get(p.username.toLowerCase()) ?? '')).slice(0, 12);
}
export async function ciudadPorRectangulo(x0: number, y0: number, x1: number, y1: number, q?: string, visorId: string | null = null): Promise<Parcela[]> {
	const f = { x0: Math.min(x0, x1), y0: Math.min(y0, y1), x1: Math.max(x0, x1), y1: Math.max(y0, y1) };
	const area = (f.x1 - f.x0 + 1) * (f.y1 - f.y0 + 1);
	if (area > MAPA_RECT_MAX_AREA) throw new HTTPException(400, { message: 'Datos inválidos: rectangulo: área mayor a 400 celdas', cause: { field: 'rectangulo' } });
	return proyectarCiudad(await filtrarBloqueados(await filasCiudad(f, q), visorId), visorId);
}

// Resumen de la ciudad: totales, extensión ocupada y celdas libres del envolvente.
export async function resumenCiudad(): Promise<{
	total_parcelas: number;
	x_min: number | null;
	y_min: number | null;
	x_max: number | null;
	y_max: number | null;
	celdas_libres: number;
}> {
	const filas = await orm()
		.select({
			total: sql<string>`COUNT(*)`.as('total'),
			xMin: sql<number | null>`MIN(${parcelas.x})`.as('x_min'),
			yMin: sql<number | null>`MIN(${parcelas.y})`.as('y_min'),
			xMax: sql<number | null>`MAX(${parcelas.x})`.as('x_max'),
			yMax: sql<number | null>`MAX(${parcelas.y})`.as('y_max')
		})
		.from(parcelas)
		.where(eq(parcelas.estado, 'ocupada'));
	const r = filas[0];
	const total = Number(r?.total ?? 0);
	if (total === 0 || r?.xMin == null || r?.yMin == null || r?.xMax == null || r?.yMax == null)
		return { total_parcelas: 0, x_min: null, y_min: null, x_max: null, y_max: null, celdas_libres: 0 };
	const envolvente = (Number(r.xMax) - Number(r.xMin) + 1) * (Number(r.yMax) - Number(r.yMin) + 1);
	return {
		total_parcelas: total,
		x_min: Number(r.xMin),
		y_min: Number(r.yMin),
		x_max: Number(r.xMax),
		y_max: Number(r.yMax),
		celdas_libres: envolvente - total
	};
}
