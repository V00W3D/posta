// TYPE: Functional
// ROLE: Shared helpers for the world endpoints (profile fields, attributes, store).
// RESPONSIBILITY: Providing runSaveField/runReadField/runUpsert plus field defs.
// MAIN OPERATION: runUpsert (+runSaveField, runReadField) are shared readers/writers.

import { and, eq, sql } from 'drizzle-orm';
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
import { orm } from '../../../db.ts';
import { userAttributes, userNames, users } from '../../../schema.ts';
import { markMediaUsage } from '../media/common.ts';


/**
 * Definición de campo simple de perfil (columna, claves de body/respuesta y validador).
 */
export type FieldDef = { column: 'photoUrl' | 'bio'; bodyKey: string; respKey: string; check: (raw: unknown) => string | null };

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

// Perfil público (sin tarjeta del mapa desde MAPA-12).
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
	reputacion?: Array<{ rubro: string; bien: number; mal: number }>;
}

// Propósito: única fuente del perfil público (perfil y listado).
// Busca case-insensitive, excluye borradas y jamás expone
// email/teléfono/sexo/ocultos. SOC-02: blockedBetween → 404 sin oráculo.
// PRIV-01: perfil no visible → 200 con locked ({privado:true}, sin foto/bio/atributos).
/**
 * Única fuente del perfil público (perfil y listado).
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
		n_seguidos: cont.seguidos,
		reputacion: await reputationOf(row.id)
	};
}

/**
 * Símbolo exportado `reputationOf`. Proyección pública: conteos bien/mal
 * por rubro (la calcula refreshReputation; nadie la edita a mano).
 */
export const reputationOf = async (userId: string): Promise<Array<{ rubro: string; bien: number; mal: number }>> => {
	const { userReputation } = await import('../../../schema.ts');
	const { fetchSettings } = await import('../auth/settings.ts');
	const settings = (await fetchSettings(userId)) as { mostrar_reputacion?: boolean };
	if (settings.mostrar_reputacion === false) return [];
	const rows = await orm()
		.select({ rubro: userReputation.rubro, bien: userReputation.bien, mal: userReputation.mal })
		.from(userReputation)
		.where(eq(userReputation.userId, userId));
	return rows;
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