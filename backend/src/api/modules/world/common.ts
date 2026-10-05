// TYPE: Functional
// ROLE: Shared helpers for the world endpoints (plots, fields, attributes).
// RESPONSIBILITY: Providing runPlots/runSaveField/runReadField/runUpsert plus field defs.
// MAIN OPERATION: runPlots (+runUpsert, runSaveField, runReadField) are shared readers/writers.

import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import {
	ATTRIBUTE_LIMITS,
	ACCOUNT_LIMITS,
	isFieldError,
	fieldError,
	checkBio,
	checkMapKey,
	checkPhoto,
	AttributeValueSchema,
	type Attribute
} from '../../../contracts/index.ts';
import * as v from 'valibot';
import { orm, type Db } from '../../../db.ts';
import { groupMembers, groups, plots, posts, roles, userAttributes, userNames, users } from '../../../schema.ts';
import { vigente } from '../posts/common.ts';
import { visibleAttributesByGroup } from '../groups/common.ts';
import { markMediaUsage } from '../media/common.ts';


/**
 * Definición de campo simple de perfil (columna, claves de body/respuesta y validador).
 */
export type FieldDef = { column: 'photoUrl' | 'bio'; bodyKey: string; respKey: string; check: (raw: unknown) => string | null };

/** Shared city read: optional viewer, full city or rectangle (max 400 cells). */
export const runPlots = async (raw: Record<string, string | undefined>, viewer: string | null): Promise<unknown> => {
	const text = (raw['q'] ?? '').trim() || undefined;
	const dados = [raw['x0'], raw['y0'], raw['x1'], raw['y1']].filter((n) => n !== undefined);
	if (dados.length === 0) return city(text, viewer);
	if (dados.length !== 4)
		throw new HTTPException(400, { message: 'Datos inválidos: rectangulo: x0, y0, x1, y1 requeridos', cause: { field: 'rectangulo' } });
	const nums = [raw['x0'], raw['y0'], raw['x1'], raw['y1']].map((n) => Number(n));
	if (nums.some((n) => !Number.isInteger(n)))
		throw new HTTPException(400, { message: 'Datos inválidos: rectangulo: coordenadas enteras requeridas', cause: { field: 'rectangulo' } });
	return cityByRectangle(nums[0]!, nums[1]!, nums[2]!, nums[3]!, text, viewer);
};

/** Shared upsert: creates or updates one owner pair. */
export const runUpsert = async (userId: string, key: string, body: Record<string, unknown>): Promise<unknown> =>
	saveAttribute(userId, key, body as { valor?: unknown; visible?: unknown });

/** Shared field write: validates, clears on empty, marks own-media usage for photos. */
export const runSaveField = async (userId: string, def: FieldDef, raw: unknown): Promise<Record<string, string | null>> => {
	let value: string | null;
	try {
		value = def.check(raw);
	} catch (e) {
		if (isFieldError(e)) field400(e);
		throw e;
	}
	await orm().update(users).set({ [def.column]: value } as Partial<typeof users.$inferInsert>).where(eq(users.id, userId));
	if (def.column === 'photoUrl' && value) {
		const m = /^https?:\/\/[^/]+(\/media\/[0-9a-f-]{36})/i.exec(value) ?? /^(\/media\/[0-9a-f-]{36})/i.exec(value);
		if (m) {
			await markMediaUsage(m[1]!.split('?')[0]!.split('/').pop()!, `perfil:${userId}`);
		}
	}
	return { [def.respKey]: value };
};

/** Shared field read: returns the owner's current value. */
export const runReadField = async (userId: string, def: FieldDef): Promise<Record<string, string | null>> => {
	const u = await orm().select({ [def.column]: users[def.column] }).from(users).where(eq(users.id, userId)).limit(1);
	return { [def.respKey]: (u[0] as Record<string, string | null> | undefined)?.[def.column] ?? null };
};

/**
 * Definición del campo foto de perfil.
 */
export const photoDef: FieldDef = { column: 'photoUrl', bodyKey: 'foto_url', respKey: 'foto_url', check: checkPhoto };
/**
 * Definición del campo bio de perfil.
 */
export const bioDef: FieldDef = { column: 'bio', bodyKey: 'bio', respKey: 'bio', check: checkBio };
// Claves libres, visibilidad por dato, filtros solo en mapa (decisión del dueño):
// la clave se guarda normalizada (trim + minúsculas) para agrupar "Guiso"/"guiso".

// Claves reservadas de empresa (PERF-04): rubro, dirección, horario y
// contacto solo valen si tipo_cuenta = empresa (400 si no). Sin columnas
// nuevas: viven como atributos. PENDIENTE: una empresa no puede pasar a
// persona con posts de venta publicadas (sin decidir).
/**
 * Claves de atributo reservadas a cuentas empresa (rubro, dirección, horario, contacto).
 */
export const BUSINESS_KEYS = ['rubro', 'direccion', 'horario', 'contacto'] as const;
// Wire: Attribute mirrors backend/src/contracts (external contract, kept as-is).
/**
 * Atributo de perfil (clave, valor, visible); espeja el contrato de backend/src/contracts.
 */
export type { Attribute };

/** Mapea FieldError del esquema compartido a 400 con el formato del borde. */
export const field400 = (e: unknown): never => {
	if (isFieldError(e)) throw new HTTPException(400, { message: `Datos inválidos: ${e.field}: ${e.message}` });
	throw e;
}

// Reemplaza el set completo del dueño en una transacción: si falla el
// insert, no se pierde lo anterior (el delete y los inserts van juntos).
// Propósito: valida el set y rechaza claves de empresa en cuentas persona.
// Falla con 400 si el set trae rubro/dirección/horario/contacto y la
// cuenta no es empresa; si falla, nada se persiste (transacción).
/**
 * Reemplaza el set completo de atributos del dueño en transacción.
 * @param userId Dueño.
 * @param items Set nuevo a persistir.
 * @returns Los items guardados.
 * @throws HTTPException 400 si hay clave de empresa en cuenta persona.
 */
/** Símbolo exportado `replaceAttributeSet`. */
export const replaceAttributeSet = async (userId: string, items: Attribute[]): Promise<Attribute[]> => {
	const db = orm();
	const me = await db.select({ tipo: users.accountType }).from(users).where(eq(users.id, userId)).limit(1);
	const tipo = (me[0]?.tipo as string | undefined) ?? 'persona';
	const reservada = items.find((a) => (BUSINESS_KEYS as readonly string[]).includes(a.clave) || a.clave === 'dirección');
	if (reservada && tipo !== 'empresa')
		throw new HTTPException(400, { message: `Datos inválidos: atributos: la clave '${reservada.clave}' es solo para cuentas empresa` });
	await db.transaction(async (t) => {
		await t.delete(userAttributes).where(eq(userAttributes.userId, userId));
		if (items.length > 0)
			await t.insert(userAttributes).values(items.map((a) => ({ userId, key: a.clave, value: a.valor, visible: a.visible })));
	});
	return items;
}

// PERF-04: alta/edición de un atributo por clave (upsert idempotente:
// clave repetida actualiza el valor en lugar de duplicar). 400 si la clave
// o el valor están fuera de límites o si la clave es de empresa en una
// cuenta persona; si falla, nada se persiste.
// Propósito: valida clave+valor+visibilidad y persiste el par normalizado.
// Falla con 400 ante dato inválido; si falla, nada se persiste.
/**
 * Crea o actualiza un atributo por clave (upsert idempotente).
 * @param userId Dueño.
 * @param rawKey Clave cruda a normalizar.
 * @param raw Valor y visibilidad.
 * @returns El atributo guardado.
 * @throws HTTPException 400 ante dato inválido o clave de empresa en cuenta persona.
 */
/** Símbolo exportado `saveAttribute`. */
export const saveAttribute = async (
	userId: string,
	rawKey: unknown,
	raw: { valor?: unknown; visible?: unknown }
): Promise<Attribute> => {
	// `!`: campo400 no retorna nunca (lanza 400 o relanza); la
	// const-flecha pierde el estrechamiento `never` de `function`.
	let key!: string;
	try {
		if (typeof rawKey !== 'string') throw fieldError('clave', 'de 1 a 30 caracteres');
		key = checkMapKey(rawKey);
	} catch (e) {
		field400(e);
	}
	if (typeof raw.valor !== 'string')
		throw new HTTPException(400, { message: 'Datos inválidos: valor: texto requerido' });
	const valor = raw.valor.trim();
	const rv = v.safeParse(AttributeValueSchema, valor);
	if (!rv.success)
		throw new HTTPException(400, { message: `Datos inválidos: valor: ${rv.issues[0]?.message ?? 'valor inválido'}` });
	if (raw.visible !== undefined && typeof raw.visible !== 'boolean')
		throw new HTTPException(400, { message: 'Datos inválidos: visible: booleano requerido' });
	const visible = (raw.visible as boolean | undefined) ?? true;
	const db = orm();
	const me = await db.select({ tipo: users.accountType }).from(users).where(eq(users.id, userId)).limit(1);
	const tipo = (me[0]?.tipo as string | undefined) ?? 'persona';
	if ((BUSINESS_KEYS as readonly string[]).includes(key!) || key! === 'dirección')
		if (tipo !== 'empresa')
			throw new HTTPException(400, { message: `Datos inválidos: atributos: la clave '${key}' es solo para cuentas empresa` });
	const existing = await db.select({ clave: userAttributes.key }).from(userAttributes).where(eq(userAttributes.userId, userId));
	if (!existing.some((f) => f.clave === key) && existing.length >= ATTRIBUTE_LIMITS.set.max)
		throw new HTTPException(400, { message: `Datos inválidos: atributos: máximo ${ATTRIBUTE_LIMITS.set.max} por usuario` });
	const alreadyExists = existing.some((f) => f.clave === key);
	if (alreadyExists)
		await db.update(userAttributes).set({ value: valor, visible }).where(and(eq(userAttributes.userId, userId), eq(userAttributes.key, key!)));
	else await db.insert(userAttributes).values({ userId, key: key!, value: valor, visible });
	return { clave: key!, valor, visible };
}

// PERF-04: baja idempotente por clave (inexistente → 200 sin error).
// Propósito: quitar un par sin que repetir el borrado falle.
// Falla con 400 si la clave es inválida; nunca con 404.
/**
 * Borra un atributo por clave (idempotente: inexistente → ok).
 * @param userId Dueño.
 * @param rawKey Clave cruda.
 * @returns Confirmación.
 * @throws HTTPException 400 si la clave es inválida.
 */
/** Símbolo exportado `removeAttribute`. */
export const removeAttribute = async (userId: string, rawKey: unknown): Promise<{ ok: true }> => {
	let key: string;
	try {
		if (typeof rawKey !== 'string') throw fieldError('clave', 'de 1 a 30 caracteres');
		key = checkMapKey(rawKey);
	} catch (e) {
		field400(e);
	}
	await orm().delete(userAttributes).where(and(eq(userAttributes.userId, userId), eq(userAttributes.key, key!)));
	return { ok: true };
}

// PERF-05: cambia solo el flag visible de un atributo propio (inexistente → 404).
// Propósito: ocultar/mostrar sin reenviar el valor.
// Falla con 404 si la clave no existe; con 400 si visible no es booleano.
/**
 * Cambia solo la visibilidad de un atributo propio.
 * @param userId Dueño.
 * @param rawKey Clave cruda.
 * @param visible Nuevo flag.
 * @returns El atributo actualizado.
 * @throws HTTPException 404 si no existe; 400 si visible no es booleano.
 */
/** Símbolo exportado `changeAttributeVisibility`. */
export const changeAttributeVisibility = async (
	userId: string,
	rawKey: unknown,
	visible: unknown
): Promise<Attribute> => {
	let key: string;
	try {
		if (typeof rawKey !== 'string') throw fieldError('clave', 'de 1 a 30 caracteres');
		key = checkMapKey(rawKey);
	} catch (e) {
		field400(e);
	}
	if (typeof visible !== 'boolean')
		throw new HTTPException(400, { message: 'Datos inválidos: visible: booleano requerido' });
	const rows = await orm()
		.select({ clave: userAttributes.key, valor: userAttributes.value })
		.from(userAttributes)
		.where(and(eq(userAttributes.userId, userId), eq(userAttributes.key, key!)))
		.limit(1);
	const found = rows[0];
	if (!found) throw new HTTPException(404, { message: 'No encontrado' });
	await orm().update(userAttributes).set({ visible }).where(and(eq(userAttributes.userId, userId), eq(userAttributes.key, key!)));
	return { clave: key!, valor: found.valor, visible };
}

/** Atributos del dueño (todos, incluidos privados), ordenados por clave. */
export const ownAttributes = async (userId: string): Promise<Attribute[]> => {
	const rows = await orm()
		.select({ clave: userAttributes.key, valor: userAttributes.value, visible: userAttributes.visible })
		.from(userAttributes)
		.where(eq(userAttributes.userId, userId))
		.orderBy(userAttributes.key);
	return rows;
}

/** Atributos públicos de un username (solo visibles; case-insensitive); inexistente o borrado → 404. */
export const publicAttributes = async (username: string): Promise<Attribute[]> => {
	const u = await orm().select({ id: users.id }).from(users).where(sql`lower(${users.username}) = lower(${username}) AND ${users.deleted} = false`).limit(1);
	const row = u[0];
	if (!row) throw new HTTPException(404, { message: 'No encontrado' });
	return orm()
		.select({ clave: userAttributes.key, valor: userAttributes.value, visible: userAttributes.visible })
		.from(userAttributes)
		.where(and(eq(userAttributes.userId, row.id), eq(userAttributes.visible, true)))
		.orderBy(userAttributes.key);
}

/** Claves distintas con conteo de plots que la muestran (solo visibles). */
export const mapKeysList = async (): Promise<Array<{ clave: string; terrenos: number }>> => {
	const rows = await orm()
		.select({ clave: userAttributes.key, terrenos: sql<string>`COUNT(DISTINCT ${userAttributes.userId})`.as('terrenos') })
		.from(userAttributes)
		.innerJoin(users, eq(users.id, userAttributes.userId))
		.where(and(eq(userAttributes.visible, true), eq(users.deleted, false)))
		.groupBy(userAttributes.key)
		.orderBy(userAttributes.key);
	return rows.map((f) => ({ clave: f.clave, terrenos: Number(f.terrenos) }));
}

/** Valores con conteo de plots para una clave (solo visibles; métricas y chips del filtro). */
export const mapValuesList = async (key: string): Promise<Array<{ valor: string; terrenos: number }>> => {
	// `!`: ver arriba, campo400 no retorna nunca.
	let normKey!: string;
	try {
		normKey = checkMapKey(key);
	} catch (e) {
		field400(e);
	}
	const rows = await orm()
		.select({ valor: userAttributes.value, terrenos: sql<string>`COUNT(DISTINCT ${userAttributes.userId})`.as('terrenos') })
		.from(userAttributes)
		.innerJoin(users, eq(users.id, userAttributes.userId))
		.where(and(eq(userAttributes.key, normKey), eq(userAttributes.visible, true), eq(users.deleted, false)))
		.groupBy(userAttributes.value)
		.orderBy(userAttributes.value);
	return rows.map((f) => ({ valor: f.valor, terrenos: Number(f.terrenos) }));
}

/** Visibles por usuario para el mapa: userId → [{ clave, valor}]. */
export const visibleAttributesByUser = async (userIds: string[]): Promise<Map<string, Attribute[]>> => {
	const por = new Map<string, Attribute[]>();
	if (userIds.length === 0) return por;
	const rows = await orm()
		.select({ userId: userAttributes.userId, clave: userAttributes.key, valor: userAttributes.value })
		.from(userAttributes)
		.where(and(eq(userAttributes.visible, true), sql`${userAttributes.userId} IN (${sql.join(userIds.map((id) => sql`${id}::uuid`), sql`, `)})`))
		.orderBy(userAttributes.key);
	for (const f of rows) {
		const l = por.get(f.userId) ?? [];
		l.push({ clave: f.clave, valor: f.valor, visible: true });
		por.set(f.userId, l);
	}
	return por;
}

// Propósito: primera celda libre en espiral cuadrada desde (0,0), con bloqueo
// de transacción. El pg_advisory_xact_lock serializa altas concurrentes dentro
// de la transacción de alta (register/groups); el UNIQUE (x,y) es la red de
// seguridad ante carreras. Las celdas liberadas (estado != 'ocupada') se
// reutilizan por ser las primeras libres de la espiral. Nunca se mueve a nadie.
const createSpiral = (): { siguiente: () => { x: number; y: number } } => {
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

/**
 * Asigna la primera celda libre en espiral desde (0,0) al ocupante (con lock de transacción).
 * @param t Transacción o DB.
 * @param ocupanteId Id del ocupante.
 * @param ocupanteTipo Tipo de ocupante.
 * @returns Coordenadas asignadas.
 * @throws Error si no hay celda libre tras reintentos.
 */
/** Símbolo exportado `assignPlot`. */
export const assignPlot = async (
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
		const ocupadas = await t.select({ x: plots.x, y: plots.y }).from(plots);
		const vistas = new Set(ocupadas.map((c) => `${c.x},${c.y}`));
		let celda = { x: 0, y: 0 };
		const it = createSpiral();
		for (;;) {
			const c = it.siguiente();
			if (!vistas.has(`${c.x},${c.y}`)) { celda = c; break; }
		}
		try {
			await t.insert(plots).values({ x: celda.x, y: celda.y, occupantType: ocupanteTipo, occupantId: ocupanteId, status: 'ocupada' });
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

/**
 * Asigna isla a una cuenta (usuario o grupo): misma espiral que assignPlot
 * pero en grilla propia con offset +10000 en x (sin chocar con parcelas).
 * @param t Transacción o DB.
 * @param id Id de la cuenta en su tabla.
 * @param tabla Tabla ('users' o 'grupos').
 * @returns Coordenadas de isla asignadas.
 */
// Propósito: primera celda libre de la grilla de islas (espiral + offset);
// si ya tiene isla, la conserva. Efecto: setea isla_x/isla_y en su tabla.
/** Símbolo exportado `assignIsland`. */
export const assignIsland = async (
	t: Omit<Db, 'transaction'> | Db,
	id: string,
	tabla: 'users' | 'grupos' = 'users'
): Promise<{ x: number; y: number }> => {
	// Misma espiral que assignPlot, grilla separada con offset +10000 en x.
	// Tolerancia: valores enteros en double precision, igualdad exacta basta.
	await t.execute(sql`SELECT pg_advisory_xact_lock(721072)`);
	const col = tabla === 'users' ? users : groups;
	for (let intento = 0; intento < 20; intento++) {
		const rows = await t
			.select({ x: col.islaX, y: col.islaY })
			.from(col)
			.where(and(sql`${col.islaX} IS NOT NULL`, sql`${col.islaY} IS NOT NULL`));
		const vistas = new Set(rows.map((c) => `${c.x},${c.y}`));
		let celda = { x: 10000, y: 0 };
		const it = createSpiral();
		for (;;) {
			const c = it.siguiente();
			const gx = c.x + 10000;
			if (!vistas.has(`${gx},${c.y}`)) { celda = { x: gx, y: c.y }; break; }
		}
		try {
			const ya = await t
				.select({ x: col.islaX })
				.from(col)
				.where(eq(col.id, id))
				.limit(1);
			if (ya[0]?.x != null) {
				const cur = await t
					.select({ x: col.islaX, y: col.islaY })
					.from(col)
					.where(eq(col.id, id))
					.limit(1);
				return { x: Number(cur[0]?.x), y: Number(cur[0]?.y) };
			}
			await t
				.update(col)
				.set({ islaX: celda.x, islaY: celda.y } as never)
				.where(and(eq(col.id, id), sql`${col.islaX} IS NULL`));
			return celda;
		} catch (e) {
			const msg = String(e);
			if (/isla_xy|duplicate|unique/i.test(msg) && intento < 19) continue;
			throw e;
		}
	}
	throw new Error('sin isla libre tras reintentos');
}

// Propósito: liberar la parcela del ocupante sin mover a nadie más.
// La fila pasa a 'reservada' (MAPA-02 decide la reutilización); nunca se borra
// ni se reordena. DECISIÓN MAPA-02: no hay columna reservada_hasta; el plazo
// de 30d se mide con users.deleted_at (ver purgarCuentas); liberada_at solo
// registra el momento de la reserva.
/**
 * Libera la parcela del ocupante (pasa a reservada, sin mover a nadie).
 * @param t Transacción o DB.
 * @param ocupanteId Id del ocupante.
 * @param ocupanteTipo Tipo de ocupante.
 */
/** Símbolo exportado `releasePlot`. */
export const releasePlot = async (
	t: Omit<Db, 'transaction'> | Db,
	ocupanteId: string,
	ocupanteTipo = 'usuario'
): Promise<void> => {
	await t
		.update(plots)
		.set({ status: 'reservada', releasedAt: sql`now()` })
		.where(and(eq(plots.occupantId, ocupanteId), eq(plots.occupantType, ocupanteTipo), eq(plots.status, 'ocupada')));
}

/**
 * Parcela de la ciudad (ocupante, coords, conteo y atributos visibles).
 */
export type Plot = {
	username: string;
	foto_url: string | null;
	bio: string | null;
	tipo_cuenta: string;
	tipo: 'usuario' | 'grupo';
	slug: string | null;
	nombre: string | null;
	plot: { x: number; y: number };
	n_posts: number;
	atributos: Array<{ clave: string; valor: string }>;
}

/**
 * Perfil público (sin email/teléfono/sexo ni atributos ocultos).
 */
export type PublicProfile = {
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
// email/teléfono/sexo/ocultos. SOC-02: blockedBetween → 404 sin oráculo.
// PRIV-01: perfil no visible → 200 con locked ({privado:true}, sin foto/bio/atributos).
/**
 * Única fuente del perfil público (perfil, tarjeta del mapa y listado).
 * @param username Nombre buscado (case-insensitive).
 * @param viewerId Visor o null.
 * @returns Perfil público; si no visible, versión locked con privado:true.
 * @throws HTTPException 404 si no existe, está borrado o hay bloqueo.
 */
/** Símbolo exportado `publicProfileOf`. */
export const publicProfileOf = async (username: string, viewerId: string | null = null): Promise<PublicProfile & { privado?: boolean }> => {
	const db = orm();
	const u = await db
		.select({
			id: users.id,
			username: users.username,
			photoUrl: users.photoUrl,
			bio: users.bio,
			accountType: users.accountType,
			vemail: users.vemail,
			vphone: users.vphone,
			visibilidad: users.visibility,
			createdAt: users.createdAt
		})
		.from(users)
		.where(sql`lower(${users.username}) = lower(${username}) AND ${users.deleted} = false`)
		.limit(1);
	const row = u[0];
	if (!row) throw new HTTPException(404, { message: 'No encontrado' });
	if (viewerId && viewerId !== row.id) {
		const { blockedBetween } = await import('../social/common.ts');
		if (await blockedBetween(viewerId, row.id)) throw new HTTPException(404, { message: 'No encontrado' });
	}
	const { profileVisibleTo } = await import('../../visibility.ts');
	if (!(await profileVisibleTo(viewerId, { id: row.id, visibilidad: (row as unknown as Record<string, string>).visibilidad ?? 'publico' }))) {
		return {
			user_id: row.id, username: row.username, nombre: null, foto_url: null, bio: null, tipo_cuenta: row.accountType ?? 'persona',
			alta: null, email_verificado: false, telefono_verificado: false, atributos: [], privado: true,
			n_seguidores: 0, n_seguidos: 0
		};
	}
	const visibles = await visibleAttributesByUser([row.id]);
	const { countNetwork } = await import('../social/common.ts');
	const cont = await countNetwork(username, viewerId).catch(() => ({ seguidores: 0, seguidos: 0 }));
	const nomRows = await db.select().from(userNames).where(eq(userNames.userId, row.id));
	const first = nomRows.filter((f) => f.kind === 'first').sort((a, b) => a.position - b.position).map((f) => f.name)[0] ?? '';
	const middles = nomRows.filter((f) => f.kind === 'additional').sort((a, b) => a.position - b.position).map((f) => f.name);
	const lasts = nomRows.filter((f) => f.kind === 'last').sort((a, b) => a.position - b.position).map((f) => f.name);
	const name = [first, ...middles, ...lasts].filter(Boolean).join(' ') || null;
	return {
		user_id: row.id,
		username: row.username,
		nombre: name,
		foto_url: row.photoUrl ?? null,
		bio: row.bio ?? null,
		tipo_cuenta: row.accountType ?? 'persona',
		alta: row.createdAt ? (row.createdAt as Date).toISOString() : null,
		email_verificado: row.vemail != null,
		telefono_verificado: row.vphone != null,
		atributos: (visibles.get(row.id) ?? []).map((a) => ({ clave: a.clave, valor: a.valor })),
		n_seguidores: cont.seguidores,
		n_seguidos: cont.seguidos
	};
}

// Ciudad desde plots persistentes: nadie se mueve ante altas/bajas ajenas.
// Reusa la proyección pública (foto, bio, visibles) sin copiar el select.
// PRIV-01 inexistente: sin filtro extra de visibilidad (comentario, no rama).
// GRUP-04: usuarios y groups conviven como ocupantes; cada fila trae su tipo.
// SOC-02: visorId opcional filtra ocupantes bloqueados en cualquier sentido (la caja sigue existiendo, pero el bloqueado no la abre ni la encuentra).
/**
 * Ciudad completa desde plots persistentes (con filtro de texto y bloqueo del visor).
 * @param q Texto opcional para filtrar por nombre.
 * @param viewerId Visor o null.
 * @returns Parcelas proyectadas al formato público.
 */
/** Símbolo exportado `city`. */
export const city = async (q?: string, viewerId: string | null = null): Promise<Plot[]> => {
	const rows = await cityRows(undefined, q);
	return projectCity(await filterBlocked(rows, viewerId), viewerId);
}

const filterBlocked = async (rows: CityRow[], viewerId: string | null): Promise<CityRow[]> => {
	if (!viewerId || rows.length === 0) return rows;
	const { blockedWith } = await import('../social/common.ts');
	const b = await blockedWith(viewerId);
	if (b.size === 0) return rows;
	return rows.filter((f) => !b.has(f.id));
}

// Área máxima del rectángulo visible (MAPA-02): 400 celdas.
/**
 * Área máxima del rectángulo visible en el mapa (400 celdas).
 */
export const MAP_RECT_MAX_AREA = 400;

type CityRow = {
	type: 'usuario' | 'grupo';
	username: string;
	photoUrl: string | null;
	bio: string | null;
	accountType: string | null;
	slug: string | null;
	nombre: string | null;
	id: string;
	x: number;
	y: number;
	visibilidad: string | null;
}

type CityFilter = {
	rect?: { x0: number; y0: number; x1: number; y1: number };
	q?: string;
	// Subconjunto de usuarios (sugerencias): evita escanear la ciudad entera.
	ids?: string[];
}

// Propósito: una sola lectura de ocupantes por tipo (usuarios vivos +
// groups vigentes) sobre la misma tabla plots. Si falla un lado, falla
// todo (sin ciudad a medias). El texto q filtra por nombre (ilike).
const cityRows = async (
	f?: { x0: number; y0: number; x1: number; y1: number },
	q?: string,
	ids?: string[]
): Promise<CityRow[]> => {
	const filtro: CityFilter = {};
	if (f) filtro.rect = f;
	if (ids) filtro.ids = ids;
	const t = (q ?? '').trim().toLowerCase();
	if (t) filtro.q = t;
	const condsRect = (alias: typeof plots) => {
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
			photoUrl: users.photoUrl,
			bio: users.bio,
			accountType: users.accountType,
			id: users.id,
			visibilidad: users.visibility,
			x: plots.x,
			y: plots.y
		})
		.from(plots)
		.innerJoin(users, and(eq(users.id, plots.occupantId), eq(plots.occupantType, 'usuario')));
	const condsU = [eq(users.deleted, false), eq(plots.status, 'ocupada'), ...condsRect(plots)];
	if (filtro.q) condsU.push(sql`lower(${users.username}) LIKE ${'%' + filtro.q + '%'}`);
	if (filtro.ids) condsU.push(filtro.ids.length === 0 ? sql`false` : inArray(users.id, filtro.ids));
	const us = await baseU.where(and(...condsU)).orderBy(asc(plots.y), asc(plots.x));
	const baseG = orm()
		.select({
			slug: groups.slug,
			nombre: groups.name,
			photoUrl: groups.photoUrl,
			bio: groups.bio,
			id: groups.id,
			visibilidad: groups.visibility,
			x: plots.x,
			y: plots.y
		})
		.from(plots)
		.innerJoin(groups, and(eq(groups.id, plots.occupantId), eq(plots.occupantType, 'grupo')));
	const condsG = [eq(groups.deleted, false), eq(plots.status, 'ocupada'), ...condsRect(plots)];
	// Con subconjunto de usuarios no hay groups que traer (las sugerencias son de cuentas).
	if (filtro.ids) condsG.push(sql`false`);
	if (filtro.q)
		condsG.push(sql`(lower(${groups.slug}) LIKE ${'%' + filtro.q + '%'} OR lower(${groups.name}) LIKE ${'%' + filtro.q + '%'})`);
	const gs = await baseG.where(and(...condsG)).orderBy(asc(plots.y), asc(plots.x));
	const rows: CityRow[] = [
		...us.map((r) => ({ type: 'usuario' as const, username: r.username, photoUrl: r.photoUrl, bio: r.bio, accountType: r.accountType, slug: null, nombre: null, id: r.id, x: r.x, y: r.y, visibilidad: (r as unknown as Record<string, string | null>).visibilidad ?? 'publico' })),
		...gs.map((r) => ({ type: 'grupo' as const, username: r.slug, photoUrl: r.photoUrl, bio: r.bio, accountType: 'grupo', slug: r.slug, nombre: r.nombre, id: r.id, x: r.x, y: r.y, visibilidad: (r as unknown as Record<string, string | null>).visibilidad ?? 'publico' }))
	];
	rows.sort((a, b) => a.y - b.y || a.x - b.x);
	return rows;
}

// n_postas con vigencia del feed (no borrada, no resuelta, no vencida) y
// acotado a los autores devueltos: el tiempo depende del rectángulo, no del total.
// PRIV-01: cuenta solo lo que el visor puede ver (publica + propia +
// seguidores/cercanos/miembro según vínculos; admin todo).
// GRUP-03: la posta de grupo cuenta en la caja del grupo (por grupo_id), no en la del autor.
const countsOf = async (ids: string[], viewerId: string | null = null): Promise<Map<string, number>> => {
	const por = new Map<string, number>();
	if (ids.length === 0) return por;
	const { visibleTo } = await import('../../visibility.ts');
	const vis = visibleTo(viewerId);
	const inSql = sql.join(ids.map((id) => sql`${id}::uuid`), sql`, `);
	const porAutor = await orm()
		.select({ clave: posts.authorId, n: sql<string>`COUNT(*)`.as('n') })
		.from(posts)
		.innerJoin(users, eq(users.id, posts.authorId))
		.leftJoin(groups, eq(groups.id, posts.groupId))
		.where(and(vigente(), vis, sql`${posts.authorId} IN (${inSql})`, isNull(posts.groupId)))
		.groupBy(posts.authorId);
	for (const c of porAutor) por.set(c.clave, (por.get(c.clave) ?? 0) + Number(c.n));
	const porGrupo = await orm()
		.select({ clave: posts.groupId, n: sql<string>`COUNT(*)`.as('n') })
		.from(posts)
		.innerJoin(users, eq(users.id, posts.authorId))
		.leftJoin(groups, eq(groups.id, posts.groupId))
		.where(and(vigente(), vis, sql`${posts.groupId} IN (${inSql})`))
		.groupBy(posts.groupId);
	for (const c of porGrupo) if (c.clave) por.set(c.clave, (por.get(c.clave) ?? 0) + Number(c.n));
	return por;
}

const projectCity = async (rows: CityRow[], viewerId: string | null = null): Promise<Plot[]> => {
	const porAutor = await countsOf(rows.map((f) => f.id), viewerId);
	// PRIV-02: la caja respeta mostrar_foto/mostrar_bio (filtra lo que el dueño oculta).
	let settingsById = new Map<string, { mostrar_foto: boolean; mostrar_bio: boolean }>();
	try {
		const { fetchSettingsFor } = await import('../auth/settings.ts');
		const allSettings = await fetchSettingsFor(rows.filter((f) => f.type === 'usuario').map((f) => f.id));
		for (const [id, a] of allSettings) settingsById.set(id, a);
	} catch { /* defaults = mostrar */ }
	const idsU = rows.filter((f) => f.type === 'usuario').map((f) => f.id);
	const idsG = rows.filter((f) => f.type === 'grupo').map((f) => f.id);
	const [visU, visG] = await Promise.all([visibleAttributesByUser(idsU), visibleAttributesByGroup(idsG)]);
	const sinVisible = (a: Attribute): { clave: string; valor: string } => ({ clave: a.clave, valor: a.valor });
	// PRIV-02: caja privada → locked vía predicado único (sin comparar visibilidad acá).
	// MAPA-03: grupo privado → locked para no miembros (foto/bio/nombre/atributos ocultos).
	const { profileVisibleTo, isGroupPrivate } = await import('../../visibility.ts');
	const locked = new Map<string, boolean>();
	for (const f of rows) {
		if (f.type !== 'usuario') continue;
		if (!(await profileVisibleTo(viewerId, { id: f.id, visibilidad: f.visibilidad ?? 'publico' }))) locked.set(f.id, true);
	}
	const privateGroups = rows.filter((f) => f.type === 'grupo' && isGroupPrivate(f.visibilidad));
	if (privateGroups.length > 0) {
		let isAdmin = false;
		let memberOf = new Set<string>();
		if (viewerId) {
			const adm = await orm().select({ nombre: roles.name }).from(users)
				.innerJoin(roles, eq(roles.id, users.roleId)).where(eq(users.id, viewerId)).limit(1);
			isAdmin = adm[0]?.nombre === 'admin';
			if (!isAdmin) {
				const mem = await orm().select({ groupId: groupMembers.groupId }).from(groupMembers)
					.where(and(eq(groupMembers.userId, viewerId), eq(groupMembers.status, 'activo')));
				memberOf = new Set(mem.map((m) => m.groupId));
			}
		}
		for (const g of privateGroups) if (!isAdmin && !memberOf.has(g.id)) locked.set(g.id, true);
	}
	// MAPA-03: nombre visible de usuarios desde user_names (una sola lectura).
	const names = new Map<string, string>();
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
			const name = [ord('first')[0] ?? '', ...ord('additional'), ...ord('last')].filter(Boolean).join(' ') || null;
			if (name) names.set(id, name);
		}
	}
	return rows.map((f) => {
		if (locked.get(f.id))
			return { username: f.username, foto_url: null, bio: null, tipo_cuenta: f.accountType ?? 'persona', tipo: f.type, slug: f.slug, nombre: null, plot: { x: f.x, y: f.y }, n_posts: 0, atributos: [], privado: true } as Plot & { privado: boolean };
		const settings = settingsById.get(f.id);
		return {
		username: f.username,
		foto_url: settings && !settings.mostrar_foto ? null : (f.photoUrl ?? null),
		bio: settings && !settings.mostrar_bio ? null : (f.bio ?? null),
		tipo_cuenta: f.accountType ?? 'persona',
		tipo: f.type,
		slug: f.slug,
		nombre: f.type === 'grupo' ? f.nombre : (names.get(f.id) ?? null),
		plot: { x: f.x, y: f.y },
		n_posts: porAutor.get(f.id) ?? 0,
		atributos: ((f.type === 'grupo' ? visG.get(f.id) : visU.get(f.id)) ?? []).map(sinVisible)
	};
	});
}

// Rectángulo visible: normaliza orden (x0<=x1, y0<=y1); área > 400 → 400.
// q opcional filtra por nombre (username de usuario, slug/nombre de grupo).
// MAPA-07: vecinasDe devuelve las 8 celdas de alrededor (mismo esquema
// plots, PRIV-01 aplicado); respeta bordes y celdas libres (solo ocupadas).
/**
 * Las 8 celdas vecinas ocupadas alrededor de (x, y).
 * @param x Columna central.
 * @param y Fila central.
 * @param viewerId Visor o null.
 * @returns Parcelas vecinas (sin la central).
 */
/** Símbolo exportado `neighborsOf`. */
export const neighborsOf = async (x: number, y: number, viewerId: string | null = null): Promise<Plot[]> => {
	const todas = await cityByRectangle(x - 1, y - 1, x + 1, y + 1, undefined, viewerId);
	return todas.filter((p) => !(p.plot.x === x && p.plot.y === y));
}

// MAPA-07: sugerencias por atributos visibles (misma vive_en). Excluye
// bloqueados (cualquier sentido, vía ciudad), silenciados (cualquier
// sentido), fuera de búsqueda (aparece_en_busqueda=false)
// y la propia caja. Sin sesión o sin vive_en visible → lista vacía.
// PENDIENTE (decisión abierta MAPA-07): mudanza de parcela; no implementada.
// MAPA-13: CA-MAPA-13-01 excluye silenciadas además de bloqueadas.
/**
 * Cajas sugeridas por mismo vive_en visible (excluye bloqueados, silenciados y fuera de búsqueda).
 * @param viewerId Visor (sin sesión → vacía).
 * @returns Hasta 12 parcelas sugeridas.
 */
/** Símbolo exportado `suggestionsFor`. */
export const suggestionsFor = async (viewerId: string | null): Promise<Plot[]> => {
	if (!viewerId) return [];
	const mias = await visibleAttributesByUser([viewerId]);
	const mia = (mias.get(viewerId) ?? []).find((a) => a.clave === 'vive_en');
	if (!mia) return [];
	// Candidatos en SQL (mismo vive_en visible): sin escanear la ciudad entera.
	// Acotado a 500: la respuesta se recorta a 12 de todos modos.
	const { userAttributes } = await import('../../../schema.ts');
	const match = await orm()
		.select({ userId: userAttributes.userId })
		.from(userAttributes)
		.where(and(eq(userAttributes.key, 'vive_en'), eq(userAttributes.value, mia.valor), eq(userAttributes.visible, true)))
		.limit(500);
	const ids = [...new Set(match.map((m) => m.userId))].filter((id) => id !== viewerId);
	if (ids.length === 0) return [];
	const todas = await projectCity(await filterBlocked(await cityRows(undefined, undefined, ids), viewerId), viewerId);
	const candidatas = todas.filter(
		(p) => p.tipo === 'usuario' && (p.atributos ?? []).some((a) => a.clave === 'vive_en' && a.valor === mia.valor)
	);
	// Excluye la propia caja (por username del visor) y fuera de búsqueda.
	const myRows = await orm().select({ username: users.username }).from(users).where(eq(users.id, viewerId as string)).limit(1);
	const myName = (myRows[0]?.username ?? '').toLowerCase();
	let fuera = new Set<string>();
	if (candidatas.length > 0) try {
		const { fetchSettingsFor } = await import('../auth/settings.ts');
		const ids = await orm().select({ id: users.id, username: users.username }).from(users)
			.where(sql`lower(${users.username}) IN (${sql.join(candidatas.map((p) => sql`lower(${p.username})`), sql`, `)})`);
		const byName = new Map(ids.map((r) => [r.username.toLowerCase(), r.id]));
		const settingsByName = await fetchSettingsFor([...byName.values()]);
		const nameDeId = new Map([...byName.entries()].map(([n, id]) => [id, n]));
		for (const [id, a] of settingsByName) if (!a.aparece_en_busqueda && nameDeId.get(id)) fuera.add(nameDeId.get(id)!);
	} catch { /* sin ajustes = aparece */ }
	// MAPA-13: excluye también silenciados en cualquier sentido.
	let muted = new Set<string>();
	if (candidatas.length > 0) try {
		const { links: vinc } = await import('../../../schema.ts');
		const { mutedIds } = await import('../social/common.ts');
		const rev = await orm().select({ originId: vinc.originId })
			.from(vinc)
			.where(and(eq(vinc.destinationId, viewerId as string), eq(vinc.type, 'silencio')))
			.limit(5000);
		muted = await mutedIds(viewerId as string);
		for (const r of rev) muted.add(r.originId);
	} catch { /* sin vínculos = nada que excluir */ }
	// Mapea usernames candidatos a ids para aplicar el filtro de silencio.
	let idPorName = new Map<string, string>();
	if (muted.size > 0) try {
		const rows = await orm().select({ id: users.id, username: users.username }).from(users)
			.where(sql`lower(${users.username}) IN (${sql.join(candidatas.map((p) => sql`lower(${p.username})`), sql`, `)})`);
		idPorName = new Map(rows.map((r) => [r.username.toLowerCase(), r.id]));
	} catch { /* sin mapeo = no se filtra por silencio */ }
	void fuera;
	return candidatas.filter((p) => p.username.toLowerCase() !== myName && !fuera.has(p.username.toLowerCase()) && !muted.has(idPorName.get(p.username.toLowerCase()) ?? '')).slice(0, 12);
}
/**
 * Ciudad por rectángulo (normaliza orden; área mayor a 400 → 400).
 * @param x0 Columna inicial.
 * @param y0 Fila inicial.
 * @param x1 Columna final.
 * @param y1 Fila final.
 * @param q Filtro de texto opcional.
 * @param viewerId Visor o null.
 * @returns Parcelas del rectángulo.
 * @throws HTTPException 400 si el área supera 400 celdas.
 */
/** Símbolo exportado `cityByRectangle`. */
export const cityByRectangle = async (x0: number, y0: number, x1: number, y1: number, q?: string, viewerId: string | null = null): Promise<Plot[]> => {
	const f = { x0: Math.min(x0, x1), y0: Math.min(y0, y1), x1: Math.max(x0, x1), y1: Math.max(y0, y1) };
	const area = (f.x1 - f.x0 + 1) * (f.y1 - f.y0 + 1);
	if (area > MAP_RECT_MAX_AREA) throw new HTTPException(400, { message: 'Datos inválidos: rectangulo: área mayor a 400 celdas', cause: { field: 'rectangulo' } });
	return projectCity(await filterBlocked(await cityRows(f, q), viewerId), viewerId);
}

// Resumen de la ciudad: totales, extensión ocupada y celdas libres del envolvente.
/**
 * Resume la ciudad (totales, extensión ocupada y celdas libres del envolvente).
 * @returns Totales y bordes del envolvente.
 */
export const citySummary = async (): Promise<{
	total_parcelas: number;
	x_min: number | null;
	y_min: number | null;
	x_max: number | null;
	y_max: number | null;
	celdas_libres: number;
}> => {
	const rows = await orm()
		.select({
			total: sql<string>`COUNT(*)`.as('total'),
			xMin: sql<number | null>`MIN(${plots.x})`.as('x_min'),
			yMin: sql<number | null>`MIN(${plots.y})`.as('y_min'),
			xMax: sql<number | null>`MAX(${plots.x})`.as('x_max'),
			yMax: sql<number | null>`MAX(${plots.y})`.as('y_max')
		})
		.from(plots)
		.where(eq(plots.status, 'ocupada'));
	const r = rows[0];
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

/**
 * Sugerencia de atributo del mapa (clave + valor).
 */
export type SuggestionAttribute = { clave: string; valor: string }
/**
 * Sugerencia de cuenta del mapa (tipo + nombre).
 */
export type SuggestionAccount = { type: 'usuario' | 'grupo'; nombre: string }
/**
 * Sugerencia de posta del mapa (id + título + ocupante).
 */
export type SuggestionPost = { id: string; titulo: string; ocupante: string }

/**
 * Tres grupos de sugerencias del buscador del mapa (atributos, cuentas, posts).
 */
export type MapSuggestionGroups = {
	atributos: SuggestionAttribute[];
	cuentas: SuggestionAccount[];
	posts: SuggestionPost[];
}

// Propósito: tres groups de hasta 4 para el panel bajo el buscador.
// Qué falla si: q vacío o sin coincidencias. Efecto: groups vacíos.
/**
 * Tres grupos de hasta 4 sugerencias para el buscador (q vacío → grupos vacíos).
 * @param qCrudo Texto buscado.
 * @param viewerId Visor o null.
 * @returns Grupos de atributos, cuentas y posts.
 */
/** Símbolo exportado `mapSuggestionGroups`. */
export const mapSuggestionGroups = async (qCrudo: string, viewerId: string | null): Promise<MapSuggestionGroups> => {
	const q = qCrudo.trim().slice(0, 80);
	if (!q) return { atributos: [], cuentas: [], posts: [] };
	const patron = `%${q}%`;
	const coincide = (col: unknown) => sql`lower(${col as never}) LIKE lower(${patron})`;

	// Grupo 1: atributos visibles cuyo clave o valor matchea.
	const rowsA = await orm()
		.select({ clave: userAttributes.key, valor: userAttributes.value })
		.from(userAttributes)
		.innerJoin(users, eq(users.id, userAttributes.userId))
		.where(and(eq(userAttributes.visible, true), eq(users.deleted, false), sql`(${coincide(userAttributes.key)} OR ${coincide(userAttributes.value)})`))
		.groupBy(userAttributes.key, userAttributes.value)
		.orderBy(userAttributes.key, userAttributes.value)
		.limit(4);
	const atributos = rowsA.map((f) => ({ clave: f.clave, valor: f.valor }));

	// Grupo 2: cuentas y groups por username/slug (máx 4 combinados).
	const rowsU = await orm()
		.select({ username: users.username, id: users.id })
		.from(users)
		.where(and(eq(users.deleted, false), coincide(users.username)))
		.orderBy(users.username)
		.limit(4);
	const rowsG = await orm()
		.select({ slug: groups.slug })
		.from(groups)
		.where(and(eq(groups.deleted, false), coincide(groups.slug)))
		.orderBy(groups.slug)
		.limit(4);
	let cuentas: SuggestionAccount[] = [
		...rowsU.map((f) => ({ type: 'usuario' as const, nombre: f.username, id: f.id })),
		...rowsG.map((f) => ({ type: 'grupo' as const, nombre: f.slug, id: null as string | null }))
	]
		.sort((a, b) => a.nombre.localeCompare(b.nombre))
		.slice(0, 4);
	// Respeta bloqueos y aparece_en_busqueda=false (solo usuarios; groups siempre visibles).
	try {
		const ids = rowsU.map((f) => f.id);
		const { fetchSettingsFor } = await import('../auth/settings.ts');
		const settingsByName = ids.length > 0 ? await fetchSettingsFor(ids) : new Map();
		const fuera = new Set([...settingsByName.entries()].filter(([, a]) => !a.aparece_en_busqueda).map(([id]) => id));
		const porId = new Map(rowsU.map((f) => [f.id, f.username]));
		let bloqueados = new Set<string>();
		if (viewerId) {
			const { blockedBetween } = await import('../social/common.ts');
			for (const f of rowsU) {
				if (await blockedBetween(viewerId, f.id)) bloqueados.add(f.id);
			}
		}
		cuentas = cuentas.filter((c) => {
			if (c.type === 'grupo') return c.nombre.toLowerCase().includes(q.toLowerCase());
			const id = [...porId.entries()].find(([, n]) => n === c.nombre)?.[0];
			if (!id) return true;
			if (fuera.has(id) && id !== viewerId) return false;
			if (bloqueados.has(id)) return false;
			return true;
		});
	} catch { /* sin ajustes = aparece */ }
	cuentas = cuentas.map(({ type, nombre }) => ({ type, nombre }));

	// Grupo 3: posts por título (máx 4; solo no borradas).
	const rowsP = await orm()
		.select({ id: posts.id, titulo: posts.title, authorUsername: users.username, authorId: posts.authorId })
		.from(posts)
		.innerJoin(users, eq(users.id, posts.authorId))
		.where(and(eq(posts.deleted, false), eq(users.deleted, false), coincide(posts.title)))
		.orderBy(posts.title)
		.limit(4);
	// Filtra posts de autores fuera de búsqueda (salvo propias).
	try {
		const { fetchSettingsFor } = await import('../auth/settings.ts');
		const settingsByName = await fetchSettingsFor([...new Set(rowsP.map((f) => f.authorId))]);
		const fuera = new Set([...settingsByName.entries()].filter(([, a]) => !a.aparece_en_busqueda).map(([id]) => id));
		var postsFiltradas = rowsP.filter((f) => !fuera.has(f.authorId) || f.authorId === viewerId);
	} catch {
		var postsFiltradas = rowsP;
	}
	const postsOut = postsFiltradas.slice(0, 4).map((f) => ({ id: f.id, titulo: f.titulo, ocupante: f.authorUsername }));

	return { atributos, cuentas, posts: postsOut };
}

/**
 * Tienda del dueño (rubro, dirección, horario, contacto; viven como atributos).
 */
export type Store = { rubro: string | null; direccion: string | null; horario: string | null; contacto: string | null };

// Propósito: aceptar horarios "día franja" legibles sin imponer un formato rígido.
// Decisión que toma: exige al menos un día (lun..dom) y una franja HH:MM-HH:MM.
// Falla con false si falta día o franja; si falla, el PUT responde 400 sin persistir.
// Los valores viven en user_atributos: rige ATTRIBUTE_LIMITS.valor (1–30).
/**
 * Valida un horario "día + franja" (exige día lun..dom y franja HH:MM-HH:MM válida).
 * @param raw Texto crudo.
 * @returns True si es válido.
 */
/** Símbolo exportado `horarioValid`. */
export const horarioValid = (raw: string): boolean => {
	const v = raw.trim().toLowerCase();
	if (v.length < ATTRIBUTE_LIMITS.valor.min || v.length > ATTRIBUTE_LIMITS.valor.max) return false;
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
/**
 * Guarda la tienda del dueño como atributos visibles (solo empresa).
 * @param userId Dueño.
 * @param body Campos a guardar.
 * @returns La tienda resultante.
 * @throws HTTPException 403 si no es empresa; 400 si el horario u otro campo es inválido.
 */
/** Símbolo exportado `saveStore`. */
export const saveStore = async (userId: string, body: Record<string, unknown>): Promise<Store> => {
	const db = orm();
	const me = await db.select({ tipo: users.accountType }).from(users).where(eq(users.id, userId)).limit(1);
	const tipo = (me[0]?.tipo as string | undefined) ?? 'persona';
	if (tipo !== 'empresa') throw new HTTPException(403, { message: 'No tenés permiso para eso' });
	const campos: Array<'rubro' | 'direccion' | 'horario' | 'contacto'> = ['rubro', 'direccion', 'horario', 'contacto'];
	for (const k of campos) {
		const v = body[k];
		if (v === undefined) continue;
		if (typeof v !== 'string' || v.trim().length < ATTRIBUTE_LIMITS.valor.min || v.trim().length > ATTRIBUTE_LIMITS.valor.max)
			throw new HTTPException(400, { message: `Datos inválidos: ${k}: texto de 1 a 30 caracteres` });
		if (k === 'horario' && !horarioValid(v))
			throw new HTTPException(400, { message: 'Datos inválidos: horario: día y franja HH:MM-HH:MM requeridos' });
	}
	for (const k of campos) {
		const v = body[k];
		if (v === undefined) continue;
		await saveAttribute(userId, k, { valor: (v as string).trim(), visible: true });
	}
	const rows = await db
		.select({ clave: userAttributes.key, valor: userAttributes.value })
		.from(userAttributes)
		.where(eq(userAttributes.userId, userId));
	const get = (k: string) => rows.find((f) => f.clave === k)?.valor ?? null;
	return { rubro: get('rubro'), direccion: get('direccion'), horario: get('horario'), contacto: get('contacto') };
}

/**
 * Valida el nombre (nombre + segundos + apellidos) según límites de cuenta.
 * @param raw Cuerpo crudo con first_name, middle_names y last_names.
 * @returns Partes normalizadas.
 * @throws FieldError si alguna parte no cumple.
 */
/** Símbolo exportado `checkNames`. */
export const checkNames = (raw: { first_name?: unknown; middle_names?: unknown; last_names?: unknown }): {
	first: string;
	middles: string[];
	lasts: string[];
} => {
	if (typeof raw.first_name !== 'string' || !raw.first_name.trim() || raw.first_name.trim().length > ACCOUNT_LIMITS.nombre.max)
		throw fieldError('first_name', 'el nombre debe medir 1 a 100 caracteres');
	const midsRaw = raw.middle_names ?? [];
	if (!Array.isArray(midsRaw) || midsRaw.length > ACCOUNT_LIMITS.segundosNames.max)
		throw fieldError('middle_names', 'como mucho 10 segundos nombres');
	const lastsRaw = raw.last_names;
	if (!Array.isArray(lastsRaw) || lastsRaw.length < ACCOUNT_LIMITS.apellidos.min || lastsRaw.length > ACCOUNT_LIMITS.apellidos.max)
		throw fieldError('last_names', 'de 1 a 10 apellidos');
	const first = raw.first_name.trim();
	const middles = midsRaw.map((m) => { if (typeof m !== 'string') throw fieldError('middle_names', 'texto requerido'); return m.trim(); }).filter(Boolean);
	const lasts = (lastsRaw as unknown[]).map((a) => { if (typeof a !== 'string' || !a.trim()) throw fieldError('last_names', 'apellido no vacío requerido'); return (a as string).trim(); });
	if (lasts.length === 0) throw fieldError('last_names', 'de 1 a 10 apellidos');
	return { first, middles, lasts };
}

/**
 * Lee el nombre del usuario desde user_names (partes ordenadas).
 * @param userId Dueño.
 * @returns Nombre en partes (first, middles, lasts).
 */
/** Símbolo exportado `namesOf`. */
export const namesOf = async (userId: string) => {
	const rows = await orm().select().from(userNames).where(eq(userNames.userId, userId));
	const first = rows.filter((f) => f.kind === 'first').sort((a, b) => a.position - b.position).map((f) => f.name)[0] ?? '';
	const middles = rows.filter((f) => f.kind === 'additional').sort((a, b) => a.position - b.position).map((f) => f.name);
	const lasts = rows.filter((f) => f.kind === 'last').sort((a, b) => a.position - b.position).map((f) => f.name);
	return { first_name: first, middle_names: middles, last_names: lasts };
}