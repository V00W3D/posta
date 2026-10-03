// TYPE: Functional
// ROLE: Shared helpers for the world endpoints (plots, fields, attributes).
// RESPONSIBILITY: Providing runPlots/runSaveField/runReadField/runUpsert plus field defs.
// MAIN OPERATION: runPlots (+runUpsert, runSaveField, runReadField) are shared readers/writers.

import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import {
	ATRIBUTO_LIMITS,
	CUENTA_LIMITS,
	esErrorCampo,
	errorCampo,
	chequearBio,
	chequearClaveMapa,
	chequearFoto,
	ValorAtributoSchema,
	type Atributo
} from 'posta-shared';
import * as v from 'valibot';
import { orm, type Db } from '../../../db.ts';
import { grupoMiembros, grupos, parcelas, postas, roles, userAtributos, userNames, users } from '../../../schema.ts';
import { vigente } from '../postas/common.ts';
import { visiblesPorGrupo } from '../grupos/common.ts';
import { marcarUsoMedio } from '../medios/common.ts';


export type FieldDef = { column: 'fotoUrl' | 'bio'; bodyKey: string; respKey: string; check: (raw: unknown) => string | null };

/** Shared city read: optional viewer, full city or rectangle (max 400 cells). */
export const runPlots = async (raw: Record<string, string | undefined>, viewer: string | null): Promise<unknown> => {
	const texto = (raw['q'] ?? '').trim() || undefined;
	const dados = [raw['x0'], raw['y0'], raw['x1'], raw['y1']].filter((n) => n !== undefined);
	if (dados.length === 0) return ciudad(texto, viewer);
	if (dados.length !== 4)
		throw new HTTPException(400, { message: 'Datos inválidos: rectangulo: x0, y0, x1, y1 requeridos', cause: { field: 'rectangulo' } });
	const nums = [raw['x0'], raw['y0'], raw['x1'], raw['y1']].map((n) => Number(n));
	if (nums.some((n) => !Number.isInteger(n)))
		throw new HTTPException(400, { message: 'Datos inválidos: rectangulo: coordenadas enteras requeridas', cause: { field: 'rectangulo' } });
	return ciudadPorRectangulo(nums[0]!, nums[1]!, nums[2]!, nums[3]!, texto, viewer);
};

/** Shared upsert: creates or updates one owner pair. */
export const runUpsert = async (userId: string, key: string, body: Record<string, unknown>): Promise<unknown> =>
	guardarAtributo(userId, key, body as { valor?: unknown; visible?: unknown });

/** Shared field write: validates, clears on empty, marks own-media usage for photos. */
export const runSaveField = async (userId: string, def: FieldDef, raw: unknown): Promise<Record<string, string | null>> => {
	let value: string | null;
	try {
		value = def.check(raw);
	} catch (e) {
		if (esErrorCampo(e)) campo400(e);
		throw e;
	}
	await orm().update(users).set({ [def.column]: value } as Partial<typeof users.$inferInsert>).where(eq(users.id, userId));
	if (def.column === 'fotoUrl' && value) {
		const m = /^https?:\/\/[^/]+(\/medios\/[0-9a-f-]{36})/i.exec(value) ?? /^(\/medios\/[0-9a-f-]{36})/i.exec(value);
		if (m) {
			await marcarUsoMedio(m[1]!.split('?')[0]!.split('/').pop()!, `perfil:${userId}`);
		}
	}
	return { [def.respKey]: value };
};

/** Shared field read: returns the owner's current value. */
export const runReadField = async (userId: string, def: FieldDef): Promise<Record<string, string | null>> => {
	const u = await orm().select({ [def.column]: users[def.column] }).from(users).where(eq(users.id, userId)).limit(1);
	return { [def.respKey]: (u[0] as Record<string, string | null> | undefined)?.[def.column] ?? null };
};

export const photoDef: FieldDef = { column: 'fotoUrl', bodyKey: 'foto_url', respKey: 'foto_url', check: chequearFoto };
export const bioDef: FieldDef = { column: 'bio', bodyKey: 'bio', respKey: 'bio', check: chequearBio };
// Claves libres, visibilidad por dato, filtros solo en mapa (decisión del dueño):
// la clave se guarda normalizada (trim + minúsculas) para agrupar "Guiso"/"guiso".

// Claves reservadas de empresa (PERF-04): rubro, dirección, horario y
// contacto solo valen si tipo_cuenta = empresa (400 si no). Sin columnas
// nuevas: viven como atributos. PENDIENTE: una empresa no puede pasar a
// persona con postas de venta publicadas (sin decidir).
export const CLAVES_EMPRESA = ['rubro', 'direccion', 'horario', 'contacto'] as const;
export type { Atributo };

/** Mapea ErrorCampo del esquema compartido a 400 con el formato del borde. */
export const campo400 = (e: unknown): never => {
	if (esErrorCampo(e)) throw new HTTPException(400, { message: `Datos inválidos: ${e.campo}: ${e.message}` });
	throw e;
}

// Reemplaza el set completo del dueño en una transacción: si falla el
// insert, no se pierde lo anterior (el delete y los inserts van juntos).
// Propósito: valida el set y rechaza claves de empresa en cuentas persona.
// Falla con 400 si el set trae rubro/dirección/horario/contacto y la
// cuenta no es empresa; si falla, nada se persiste (transacción).
export const reemplazarAtributos = async (userId: string, items: Atributo[]): Promise<Atributo[]> => {
	const db = orm();
	const me = await db.select({ tipo: users.tipoCuenta }).from(users).where(eq(users.id, userId)).limit(1);
	const tipo = (me[0]?.tipo as string | undefined) ?? 'persona';
	const reservada = items.find((a) => (CLAVES_EMPRESA as readonly string[]).includes(a.clave) || a.clave === 'dirección');
	if (reservada && tipo !== 'empresa')
		throw new HTTPException(400, { message: `Datos inválidos: atributos: la clave '${reservada.clave}' es solo para cuentas empresa` });
	await db.transaction(async (t) => {
		await t.delete(userAtributos).where(eq(userAtributos.userId, userId));
		if (items.length > 0)
			await t.insert(userAtributos).values(items.map((a) => ({ userId, ...a })));
	});
	return items;
}

// PERF-04: alta/edición de un atributo por clave (upsert idempotente:
// clave repetida actualiza el valor en lugar de duplicar). 400 si la clave
// o el valor están fuera de límites o si la clave es de empresa en una
// cuenta persona; si falla, nada se persiste.
// Propósito: valida clave+valor+visibilidad y persiste el par normalizado.
// Falla con 400 ante dato inválido; si falla, nada se persiste.
export const guardarAtributo = async (
	userId: string,
	claveCruda: unknown,
	raw: { valor?: unknown; visible?: unknown }
): Promise<Atributo> => {
	// `!`: campo400 no retorna nunca (lanza 400 o relanza); la
	// const-flecha pierde el estrechamiento `never` de `function`.
	let clave!: string;
	try {
		if (typeof claveCruda !== 'string') throw errorCampo('clave', 'de 1 a 30 caracteres');
		clave = chequearClaveMapa(claveCruda);
	} catch (e) {
		campo400(e);
	}
	if (typeof raw.valor !== 'string')
		throw new HTTPException(400, { message: 'Datos inválidos: valor: texto requerido' });
	const valor = raw.valor.trim();
	const rv = v.safeParse(ValorAtributoSchema, valor);
	if (!rv.success)
		throw new HTTPException(400, { message: `Datos inválidos: valor: ${rv.issues[0]?.message ?? 'valor inválido'}` });
	if (raw.visible !== undefined && typeof raw.visible !== 'boolean')
		throw new HTTPException(400, { message: 'Datos inválidos: visible: booleano requerido' });
	const visible = (raw.visible as boolean | undefined) ?? true;
	const db = orm();
	const me = await db.select({ tipo: users.tipoCuenta }).from(users).where(eq(users.id, userId)).limit(1);
	const tipo = (me[0]?.tipo as string | undefined) ?? 'persona';
	if ((CLAVES_EMPRESA as readonly string[]).includes(clave!) || clave! === 'dirección')
		if (tipo !== 'empresa')
			throw new HTTPException(400, { message: `Datos inválidos: atributos: la clave '${clave}' es solo para cuentas empresa` });
	const existentes = await db.select({ clave: userAtributos.clave }).from(userAtributos).where(eq(userAtributos.userId, userId));
	if (!existentes.some((f) => f.clave === clave) && existentes.length >= ATRIBUTO_LIMITS.set.max)
		throw new HTTPException(400, { message: `Datos inválidos: atributos: máximo ${ATRIBUTO_LIMITS.set.max} por usuario` });
	const ya = existentes.some((f) => f.clave === clave);
	if (ya)
		await db.update(userAtributos).set({ valor, visible }).where(and(eq(userAtributos.userId, userId), eq(userAtributos.clave, clave!)));
	else await db.insert(userAtributos).values({ userId, clave: clave!, valor, visible });
	return { clave: clave!, valor, visible };
}

// PERF-04: baja idempotente por clave (inexistente → 200 sin error).
// Propósito: quitar un par sin que repetir el borrado falle.
// Falla con 400 si la clave es inválida; nunca con 404.
export const quitarAtributo = async (userId: string, claveCruda: unknown): Promise<{ ok: true }> => {
	let clave: string;
	try {
		if (typeof claveCruda !== 'string') throw errorCampo('clave', 'de 1 a 30 caracteres');
		clave = chequearClaveMapa(claveCruda);
	} catch (e) {
		campo400(e);
	}
	await orm().delete(userAtributos).where(and(eq(userAtributos.userId, userId), eq(userAtributos.clave, clave!)));
	return { ok: true };
}

// PERF-05: cambia solo el flag visible de un atributo propio (inexistente → 404).
// Propósito: ocultar/mostrar sin reenviar el valor.
// Falla con 404 si la clave no existe; con 400 si visible no es booleano.
export const cambiarVisibilidadAtributo = async (
	userId: string,
	claveCruda: unknown,
	visible: unknown
): Promise<Atributo> => {
	let clave: string;
	try {
		if (typeof claveCruda !== 'string') throw errorCampo('clave', 'de 1 a 30 caracteres');
		clave = chequearClaveMapa(claveCruda);
	} catch (e) {
		campo400(e);
	}
	if (typeof visible !== 'boolean')
		throw new HTTPException(400, { message: 'Datos inválidos: visible: booleano requerido' });
	const filas = await orm()
		.select({ clave: userAtributos.clave, valor: userAtributos.valor })
		.from(userAtributos)
		.where(and(eq(userAtributos.userId, userId), eq(userAtributos.clave, clave!)))
		.limit(1);
	const ya = filas[0];
	if (!ya) throw new HTTPException(404, { message: 'No encontrado' });
	await orm().update(userAtributos).set({ visible }).where(and(eq(userAtributos.userId, userId), eq(userAtributos.clave, clave!)));
	return { clave: clave!, valor: ya.valor, visible };
}

/** Atributos del dueño (todos, incluidos privados), ordenados por clave. */
export const atributosPropios = async (userId: string): Promise<Atributo[]> => {
	const filas = await orm()
		.select({ clave: userAtributos.clave, valor: userAtributos.valor, visible: userAtributos.visible })
		.from(userAtributos)
		.where(eq(userAtributos.userId, userId))
		.orderBy(userAtributos.clave);
	return filas;
}

/** Atributos públicos de un username (solo visibles; case-insensitive); inexistente o borrado → 404. */
export const atributosPublicos = async (username: string): Promise<Atributo[]> => {
	const u = await orm().select({ id: users.id }).from(users).where(sql`lower(${users.username}) = lower(${username}) AND ${users.deleted} = false`).limit(1);
	const row = u[0];
	if (!row) throw new HTTPException(404, { message: 'No encontrado' });
	return orm()
		.select({ clave: userAtributos.clave, valor: userAtributos.valor, visible: userAtributos.visible })
		.from(userAtributos)
		.where(and(eq(userAtributos.userId, row.id), eq(userAtributos.visible, true)))
		.orderBy(userAtributos.clave);
}

/** Claves distintas con conteo de parcelas que la muestran (solo visibles). */
export const clavesDelMapa = async (): Promise<Array<{ clave: string; terrenos: number }>> => {
	const filas = await orm()
		.select({ clave: userAtributos.clave, terrenos: sql<string>`COUNT(DISTINCT ${userAtributos.userId})`.as('terrenos') })
		.from(userAtributos)
		.innerJoin(users, eq(users.id, userAtributos.userId))
		.where(and(eq(userAtributos.visible, true), eq(users.deleted, false)))
		.groupBy(userAtributos.clave)
		.orderBy(userAtributos.clave);
	return filas.map((f) => ({ clave: f.clave, terrenos: Number(f.terrenos) }));
}

/** Valores con conteo de parcelas para una clave (solo visibles; métricas y chips del filtro). */
export const valoresDelMapa = async (clave: string): Promise<Array<{ valor: string; terrenos: number }>> => {
	// `!`: ver arriba, campo400 no retorna nunca.
	let c!: string;
	try {
		c = chequearClaveMapa(clave);
	} catch (e) {
		campo400(e);
	}
	const filas = await orm()
		.select({ valor: userAtributos.valor, terrenos: sql<string>`COUNT(DISTINCT ${userAtributos.userId})`.as('terrenos') })
		.from(userAtributos)
		.innerJoin(users, eq(users.id, userAtributos.userId))
		.where(and(eq(userAtributos.clave, c), eq(userAtributos.visible, true), eq(users.deleted, false)))
		.groupBy(userAtributos.valor)
		.orderBy(userAtributos.valor);
	return filas.map((f) => ({ valor: f.valor, terrenos: Number(f.terrenos) }));
}

/** Visibles por usuario para el mapa: userId → [{clave, valor}]. */
export const visiblesPorUsuario = async (userIds: string[]): Promise<Map<string, Atributo[]>> => {
	const por = new Map<string, Atributo[]>();
	if (userIds.length === 0) return por;
	const filas = await orm()
		.select({ userId: userAtributos.userId, clave: userAtributos.clave, valor: userAtributos.valor })
		.from(userAtributos)
		.where(and(eq(userAtributos.visible, true), sql`${userAtributos.userId} IN (${sql.join(userIds.map((id) => sql`${id}::uuid`), sql`, `)})`))
		.orderBy(userAtributos.clave);
	for (const f of filas) {
		const l = por.get(f.userId) ?? [];
		l.push({ clave: f.clave, valor: f.valor, visible: true });
		por.set(f.userId, l);
	}
	return por;
}

// Propósito: primera celda libre en espiral cuadrada desde (0,0), con bloqueo
// de transacción. El pg_advisory_xact_lock serializa altas concurrentes dentro
// de la transacción de alta (register/grupos); el UNIQUE (x,y) es la red de
// seguridad ante carreras. Las celdas liberadas (estado != 'ocupada') se
// reutilizan por ser las primeras libres de la espiral. Nunca se mueve a nadie.
const crearEspiral = (): { siguiente: () => { x: number; y: number } } => {
	let x = 0;
	let y = 0;
	let paso = 1;
	let dir = 0; // 0:+x 1:+y 2:-x 3:-y
	let restantes = 0;
	let primero = true;
	// Mismo orden que la espiral original: (0,0), +x, +y, -x×2, -y×2, +x×3…
	const siguiente = (): { x: number; y: number } => {
		if (primero) { primero = false; return { x, y }; }
		if (restantes === 0) restantes = dir < 2 ? paso : paso + 1;
		if (dir === 0) x += 1;
		else if (dir === 1) y += 1;
		else if (dir === 2) x -= 1;
		else y -= 1;
		restantes -= 1;
		if (restantes === 0) {
			dir = (dir + 1) % 4;
			if (dir === 0) paso += 2;
		}
		return { x, y };
	};
	return { siguiente };
};

export const asignarParcela = async (
	t: Omit<Db, 'transaction'> | Db,
	ocupanteId: string,
	ocupanteTipo = 'usuario'
): Promise<{ x: number; y: number }> => {
	// Bloqueo a nivel de transacción: serializa la búsqueda primera-libre.
	await t.execute(sql`SELECT pg_advisory_xact_lock(721071)`);
	for (let intento = 0; intento < 20; intento++) {
		// Todas las filas (ocupadas y reservadas): una reservada sigue
		// ocupando su (x,y) hasta que MAPA-02 la libere; reutilizarla
		// sería robar la gracia de 30 días. Solo una celda sin fila es libre.
		const ocupadas = await t.select({ x: parcelas.x, y: parcelas.y }).from(parcelas);
		const vistas = new Set(ocupadas.map((c) => `${c.x},${c.y}`));
		let celda = { x: 0, y: 0 };
		const it = crearEspiral();
		for (;;) {
			const c = it.siguiente();
			if (!vistas.has(`${c.x},${c.y}`)) { celda = c; break; }
		}
		try {
			await t.insert(parcelas).values({ x: celda.x, y: celda.y, ocupanteTipo, ocupanteId, estado: 'ocupada' });
			return celda;
		} catch (e) {
			// Carrera residual (snapshot concurrente): reintentar con el mapa fresco.
			const msg = String(e);
			if (/uq_parcelas_xy|duplicate|unique/i.test(msg) && intento < 19) continue;
			throw e;
		}
	}
	throw new Error('sin celda libre tras reintentos');
}

// Propósito: liberar la parcela del ocupante sin mover a nadie más.
// La fila pasa a 'reservada' (MAPA-02 decide la reutilización); nunca se borra
// ni se reordena. DECISIÓN MAPA-02: no hay columna reservada_hasta; el plazo
// de 30d se mide con users.deleted_at (ver purgarCuentas); liberada_at solo
// registra el momento de la reserva.
export const liberarParcela = async (
	t: Omit<Db, 'transaction'> | Db,
	ocupanteId: string,
	ocupanteTipo = 'usuario'
): Promise<void> => {
	await t
		.update(parcelas)
		.set({ estado: 'reservada', liberadaAt: sql`now()` })
		.where(and(eq(parcelas.ocupanteId, ocupanteId), eq(parcelas.ocupanteTipo, ocupanteTipo), eq(parcelas.estado, 'ocupada')));
}

// Ancho histórico de la grilla (solo backfill de la migración 0003; ya no es
// fuente de verdad: la ciudad se lee de la tabla parcelas, sin ancho fijo).
export const COLUMNAS_CIUDAD = 32;

// Deriva el plot determinista de un índice (puro, sin colisiones: cada índice da un par único).
export const plotDe = (indice: number): { x: number; y: number } => {
	const i = Math.max(0, Math.floor(indice));
	return { x: i % COLUMNAS_CIUDAD, y: Math.floor(i / COLUMNAS_CIUDAD) };
}

export type Parcela = {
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

export type PerfilPublico = {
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
export const perfilPublicoDe = async (username: string, visorId: string | null = null): Promise<PerfilPublico & { privado?: boolean }> => {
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
		const { bloqueadoEntre } = await import('../social/common.ts');
		if (await bloqueadoEntre(visorId, row.id)) throw new HTTPException(404, { message: 'No encontrado' });
	}
	const { perfilVisiblePara } = await import('../../visibility.ts');
	if (!(await perfilVisiblePara(visorId, { id: row.id, visibilidad: (row as unknown as Record<string, string>).visibilidad ?? 'publico' }))) {
		return {
			user_id: row.id, username: row.username, nombre: null, foto_url: null, bio: null, tipo_cuenta: row.tipoCuenta ?? 'persona',
			alta: null, email_verificado: false, telefono_verificado: false, atributos: [], privado: true,
			n_seguidores: 0, n_seguidos: 0
		};
	}
	const visibles = await visiblesPorUsuario([row.id]);
	const { contarRed } = await import('../social/common.ts');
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
export const ciudad = async (q?: string, visorId: string | null = null): Promise<Parcela[]> => {
	const filas = await filasCiudad(undefined, q);
	return proyectarCiudad(await filtrarBloqueados(filas, visorId), visorId);
}

const filtrarBloqueados = async (filas: FilaCiudad[], visorId: string | null): Promise<FilaCiudad[]> => {
	if (!visorId || filas.length === 0) return filas;
	const { bloqueadosCon } = await import('../social/common.ts');
	const b = await bloqueadosCon(visorId);
	if (b.size === 0) return filas;
	return filas.filter((f) => !b.has(f.id));
}

// Área máxima del rectángulo visible (MAPA-02): 400 celdas.
export const MAPA_RECT_MAX_AREA = 400;

type FilaCiudad = {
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

type FiltroCiudad = {
	rect?: { x0: number; y0: number; x1: number; y1: number };
	q?: string;
	// Subconjunto de usuarios (sugerencias): evita escanear la ciudad entera.
	ids?: string[];
}

// Propósito: una sola lectura de ocupantes por tipo (usuarios vivos +
// grupos vigentes) sobre la misma tabla parcelas. Si falla un lado, falla
// todo (sin ciudad a medias). El texto q filtra por nombre (ilike).
const filasCiudad = async (
	f?: { x0: number; y0: number; x1: number; y1: number },
	q?: string,
	ids?: string[]
): Promise<FilaCiudad[]> => {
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
const conteosDe = async (ids: string[], visorId: string | null = null): Promise<Map<string, number>> => {
	const por = new Map<string, number>();
	if (ids.length === 0) return por;
	const { visiblePara } = await import('../../visibility.ts');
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

const proyectarCiudad = async (filas: FilaCiudad[], visorId: string | null = null): Promise<Parcela[]> => {
	const porAutor = await conteosDe(filas.map((f) => f.id), visorId);
	// PRIV-02: la caja respeta mostrar_foto/mostrar_bio (filtra lo que el dueño oculta).
	let ajm = new Map<string, { mostrar_foto: boolean; mostrar_bio: boolean }>();
	try {
		const { leerAjustesDe } = await import('../auth/settings.ts');
		const todos = await leerAjustesDe(filas.filter((f) => f.tipo === 'usuario').map((f) => f.id));
		for (const [id, a] of todos) ajm.set(id, a);
	} catch { /* defaults = mostrar */ }
	const idsU = filas.filter((f) => f.tipo === 'usuario').map((f) => f.id);
	const idsG = filas.filter((f) => f.tipo === 'grupo').map((f) => f.id);
	const [visU, visG] = await Promise.all([visiblesPorUsuario(idsU), visiblesPorGrupo(idsG)]);
	const sinVisible = (a: Atributo): { clave: string; valor: string } => ({ clave: a.clave, valor: a.valor });
	// PRIV-02: caja privada → candado vía predicado único (sin comparar visibilidad acá).
	// MAPA-03: grupo privado → candado para no miembros (foto/bio/nombre/atributos ocultos).
	const { perfilVisiblePara, isGroupPrivate } = await import('../../visibility.ts');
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
export const vecinasDe = async (x: number, y: number, visorId: string | null = null): Promise<Parcela[]> => {
	const todas = await ciudadPorRectangulo(x - 1, y - 1, x + 1, y + 1, undefined, visorId);
	return todas.filter((p) => !(p.plot.x === x && p.plot.y === y));
}

// MAPA-07: sugerencias por atributos visibles (misma vive_en). Excluye
// bloqueados (cualquier sentido, vía ciudad), silenciados (cualquier
// sentido), fuera de búsqueda (aparece_en_busqueda=false)
// y la propia caja. Sin sesión o sin vive_en visible → lista vacía.
// PENDIENTE (decisión abierta MAPA-07): mudanza de parcela; no implementada.
// MAPA-13: CA-MAPA-13-01 excluye silenciadas además de bloqueadas.
export const sugerenciasPara = async (visorId: string | null): Promise<Parcela[]> => {
	if (!visorId) return [];
	const mias = await visiblesPorUsuario([visorId]);
	const mia = (mias.get(visorId) ?? []).find((a) => a.clave === 'vive_en');
	if (!mia) return [];
	// Candidatos en SQL (mismo vive_en visible): sin escanear la ciudad entera.
	// Acotado a 500: la respuesta se recorta a 12 de todos modos.
	const { userAtributos } = await import('../../../schema.ts');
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
		const { leerAjustesDe } = await import('../auth/settings.ts');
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
		const { vinculos: vinc } = await import('../../../schema.ts');
		const { silenciadosDe } = await import('../social/common.ts');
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
export const ciudadPorRectangulo = async (x0: number, y0: number, x1: number, y1: number, q?: string, visorId: string | null = null): Promise<Parcela[]> => {
	const f = { x0: Math.min(x0, x1), y0: Math.min(y0, y1), x1: Math.max(x0, x1), y1: Math.max(y0, y1) };
	const area = (f.x1 - f.x0 + 1) * (f.y1 - f.y0 + 1);
	if (area > MAPA_RECT_MAX_AREA) throw new HTTPException(400, { message: 'Datos inválidos: rectangulo: área mayor a 400 celdas', cause: { field: 'rectangulo' } });
	return proyectarCiudad(await filtrarBloqueados(await filasCiudad(f, q), visorId), visorId);
}

// Resumen de la ciudad: totales, extensión ocupada y celdas libres del envolvente.
export const resumenCiudad = async (): Promise<{
	total_parcelas: number;
	x_min: number | null;
	y_min: number | null;
	x_max: number | null;
	y_max: number | null;
	celdas_libres: number;
}> => {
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

export type SugerenciaAtributo = { clave: string; valor: string }
export type SugerenciaCuenta = { tipo: 'usuario' | 'grupo'; nombre: string }
export type SugerenciaPosta = { id: string; titulo: string; ocupante: string }

export type SugerenciasMapa = {
	atributos: SugerenciaAtributo[];
	cuentas: SugerenciaCuenta[];
	postas: SugerenciaPosta[];
}

// Propósito: tres grupos de hasta 4 para el panel bajo el buscador.
// Qué falla si: q vacío o sin coincidencias. Efecto: grupos vacíos.
export const sugerenciasMapa = async (qCrudo: string, visorId: string | null): Promise<SugerenciasMapa> => {
	const q = qCrudo.trim().slice(0, 80);
	if (!q) return { atributos: [], cuentas: [], postas: [] };
	const patron = `%${q}%`;
	const coincide = (col: unknown) => sql`lower(${col as never}) LIKE lower(${patron})`;

	// Grupo 1: atributos visibles cuyo clave o valor matchea.
	const filasA = await orm()
		.select({ clave: userAtributos.clave, valor: userAtributos.valor })
		.from(userAtributos)
		.innerJoin(users, eq(users.id, userAtributos.userId))
		.where(and(eq(userAtributos.visible, true), eq(users.deleted, false), sql`(${coincide(userAtributos.clave)} OR ${coincide(userAtributos.valor)})`))
		.groupBy(userAtributos.clave, userAtributos.valor)
		.orderBy(userAtributos.clave, userAtributos.valor)
		.limit(4);
	const atributos = filasA.map((f) => ({ clave: f.clave, valor: f.valor }));

	// Grupo 2: cuentas y grupos por username/slug (máx 4 combinados).
	const filasU = await orm()
		.select({ username: users.username, id: users.id })
		.from(users)
		.where(and(eq(users.deleted, false), coincide(users.username)))
		.orderBy(users.username)
		.limit(4);
	const filasG = await orm()
		.select({ slug: grupos.slug })
		.from(grupos)
		.where(and(eq(grupos.deleted, false), coincide(grupos.slug)))
		.orderBy(grupos.slug)
		.limit(4);
	let cuentas: SugerenciaCuenta[] = [
		...filasU.map((f) => ({ tipo: 'usuario' as const, nombre: f.username, id: f.id })),
		...filasG.map((f) => ({ tipo: 'grupo' as const, nombre: f.slug, id: null as string | null }))
	]
		.sort((a, b) => a.nombre.localeCompare(b.nombre))
		.slice(0, 4);
	// Respeta bloqueos y aparece_en_busqueda=false (solo usuarios; grupos siempre visibles).
	try {
		const ids = filasU.map((f) => f.id);
		const { leerAjustesDe } = await import('../auth/settings.ts');
		const ajm = ids.length > 0 ? await leerAjustesDe(ids) : new Map();
		const fuera = new Set([...ajm.entries()].filter(([, a]) => !a.aparece_en_busqueda).map(([id]) => id));
		const porId = new Map(filasU.map((f) => [f.id, f.username]));
		let bloqueados = new Set<string>();
		if (visorId) {
			const { bloqueadoEntre } = await import('../social/common.ts');
			for (const f of filasU) {
				if (await bloqueadoEntre(visorId, f.id)) bloqueados.add(f.id);
			}
		}
		cuentas = cuentas.filter((c) => {
			if (c.tipo === 'grupo') return c.nombre.toLowerCase().includes(q.toLowerCase());
			const id = [...porId.entries()].find(([, n]) => n === c.nombre)?.[0];
			if (!id) return true;
			if (fuera.has(id) && id !== visorId) return false;
			if (bloqueados.has(id)) return false;
			return true;
		});
	} catch { /* sin ajustes = aparece */ }
	cuentas = cuentas.map(({ tipo, nombre }) => ({ tipo, nombre }));

	// Grupo 3: postas por título (máx 4; solo no borradas).
	const filasP = await orm()
		.select({ id: postas.id, titulo: postas.titulo, authorUsername: users.username, authorId: postas.authorId })
		.from(postas)
		.innerJoin(users, eq(users.id, postas.authorId))
		.where(and(eq(postas.deleted, false), eq(users.deleted, false), coincide(postas.titulo)))
		.orderBy(postas.titulo)
		.limit(4);
	// Filtra postas de autores fuera de búsqueda (salvo propias).
	try {
		const { leerAjustesDe } = await import('../auth/settings.ts');
		const ajm = await leerAjustesDe([...new Set(filasP.map((f) => f.authorId))]);
		const fuera = new Set([...ajm.entries()].filter(([, a]) => !a.aparece_en_busqueda).map(([id]) => id));
		var postasFiltradas = filasP.filter((f) => !fuera.has(f.authorId) || f.authorId === visorId);
	} catch {
		var postasFiltradas = filasP;
	}
	const postasOut = postasFiltradas.slice(0, 4).map((f) => ({ id: f.id, titulo: f.titulo, ocupante: f.authorUsername }));

	return { atributos, cuentas, postas: postasOut };
}

export type Tienda = { rubro: string | null; direccion: string | null; horario: string | null; contacto: string | null };

// Propósito: aceptar horarios "día franja" legibles sin imponer un formato rígido.
// Decisión que toma: exige al menos un día (lun..dom) y una franja HH:MM-HH:MM.
// Falla con false si falta día o franja; si falla, el PUT responde 400 sin persistir.
// Los valores viven en user_atributos: rige ATRIBUTO_LIMITS.valor (1–30).
export const horarioValido = (raw: string): boolean => {
	const v = raw.trim().toLowerCase();
	if (v.length < ATRIBUTO_LIMITS.valor.min || v.length > ATRIBUTO_LIMITS.valor.max) return false;
	const dias = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'];
	if (!dias.some((d) => v.includes(d))) return false;
	const m = v.match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/);
	if (!m) return false;
	const h = [Number(m[1]), Number(m[3])];
	const mi = [Number(m[2]), Number(m[4])];
	if (h.some((x) => x < 0 || x > 23) || mi.some((x) => x < 0 || x > 59)) return false;
	return h[0] * 60 + mi[0] < h[1] * 60 + mi[1];
}

// Guarda la tienda del dueño: solo empresa (persona → 403); horario inválido → 400.
// Efecto: hace upsert de las claves provistas como atributos visibles.
export const guardarTienda = async (userId: string, body: Record<string, unknown>): Promise<Tienda> => {
	const db = orm();
	const me = await db.select({ tipo: users.tipoCuenta }).from(users).where(eq(users.id, userId)).limit(1);
	const tipo = (me[0]?.tipo as string | undefined) ?? 'persona';
	if (tipo !== 'empresa') throw new HTTPException(403, { message: 'No tenés permiso para eso' });
	const campos: Array<'rubro' | 'direccion' | 'horario' | 'contacto'> = ['rubro', 'direccion', 'horario', 'contacto'];
	for (const k of campos) {
		const v = body[k];
		if (v === undefined) continue;
		if (typeof v !== 'string' || v.trim().length < ATRIBUTO_LIMITS.valor.min || v.trim().length > ATRIBUTO_LIMITS.valor.max)
			throw new HTTPException(400, { message: `Datos inválidos: ${k}: texto de 1 a 30 caracteres` });
		if (k === 'horario' && !horarioValido(v))
			throw new HTTPException(400, { message: 'Datos inválidos: horario: día y franja HH:MM-HH:MM requeridos' });
	}
	for (const k of campos) {
		const v = body[k];
		if (v === undefined) continue;
		await guardarAtributo(userId, k, { valor: (v as string).trim(), visible: true });
	}
	const filas = await db
		.select({ clave: userAtributos.clave, valor: userAtributos.valor })
		.from(userAtributos)
		.where(eq(userAtributos.userId, userId));
	const get = (k: string) => filas.find((f) => f.clave === k)?.valor ?? null;
	return { rubro: get('rubro'), direccion: get('direccion'), horario: get('horario'), contacto: get('contacto') };
}

export const chequearNombres = (raw: { first_name?: unknown; middle_names?: unknown; last_names?: unknown }): {
	first: string;
	middles: string[];
	lasts: string[];
} => {
	if (typeof raw.first_name !== 'string' || !raw.first_name.trim() || raw.first_name.trim().length > CUENTA_LIMITS.nombre.max)
		throw errorCampo('first_name', 'el nombre mide 1 a 100 caracteres');
	const midsRaw = raw.middle_names ?? [];
	if (!Array.isArray(midsRaw) || midsRaw.length > CUENTA_LIMITS.segundosNombres.max)
		throw errorCampo('middle_names', 'como mucho 10 segundos nombres');
	const lastsRaw = raw.last_names;
	if (!Array.isArray(lastsRaw) || lastsRaw.length < CUENTA_LIMITS.apellidos.min || lastsRaw.length > CUENTA_LIMITS.apellidos.max)
		throw errorCampo('last_names', 'de 1 a 10 apellidos');
	const first = raw.first_name.trim();
	const middles = midsRaw.map((m) => { if (typeof m !== 'string') throw errorCampo('middle_names', 'texto requerido'); return m.trim(); }).filter(Boolean);
	const lasts = (lastsRaw as unknown[]).map((a) => { if (typeof a !== 'string' || !a.trim()) throw errorCampo('last_names', 'apellido no vacío requerido'); return (a as string).trim(); });
	if (lasts.length === 0) throw errorCampo('last_names', 'de 1 a 10 apellidos');
	return { first, middles, lasts };
}

export const nombresDe = async (userId: string) => {
	const filas = await orm().select().from(userNames).where(eq(userNames.userId, userId));
	const first = filas.filter((f) => f.kind === 'first').sort((a, b) => a.position - b.position).map((f) => f.name)[0] ?? '';
	const middles = filas.filter((f) => f.kind === 'additional').sort((a, b) => a.position - b.position).map((f) => f.name);
	const lasts = filas.filter((f) => f.kind === 'last').sort((a, b) => a.position - b.position).map((f) => f.name);
	return { first_name: first, middle_names: middles, last_names: lasts };
}