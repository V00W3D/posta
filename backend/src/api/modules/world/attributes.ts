// TYPE: Functional
// ROLE: Profile attributes: key/value/visibility set.
// RESPONSIBILITY: Attribute service, upsert, delete, lists, replace and visibility.
// DEFINES: ver marcadores por bloque.
import { ATTRIBUTE_LIMITS, AttributeValueSchema, UsernameSchema, checkAttributeSet, checkMapKey, fieldError, isFieldError, type Attribute } from '../../../contracts/index.ts';
import { orm } from '../../../db.ts';
import { userAttributes, users } from '../../../schema/auth.ts';
import { Contract } from '../../contract.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import { runUpsert } from './profile.ts';
import { and, eq, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── attributes.ts:  Atributos de perfil (clave/valor/visibilidad). ──
/** Claves de atributos de negocio (tienda). */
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



const AttrKeyParams = v.object({ clave: v.pipe(v.string(), v.minLength(1, 'clave: requerida')) });

// ── delete-attribute.ts:  Endpoints DELETE /cuenta/atributos/:clave (idempotent delete). ──


/**
 * The contract removes all doubt: session write (origin + session), idempotent delete.
 */
export const DeleteAttributeContract = {
	path: '/cuenta/atributos/:clave',
	method: 'DELETE',
	summary: 'Delete one owner attribute (idempotent).',
	tags: ['world'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: AttrKeyParams }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'baja', answers: {} }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /cuenta/atributos/:clave.
 * Mount it with `app.route('/', deleteAttribute)`.
 */
export const deleteAttribute = defineEndpoint(DeleteAttributeContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return removeAttribute(ctx.user.userId, String(ctx.params['clave']));
});

// ── upsert-attribute.ts:  Endpoints PUT /cuenta/atributos/:clave (upsert one pair). ──

const AttrOneBody = v.object({ valor: v.unknown(), visible: v.optional(v.unknown()) });

/**
 * The contract removes all doubt: session write (origin + session), upserts one pair.
 */
export const UpsertAttributeContract = {
	path: '/cuenta/atributos/:clave',
	method: 'PUT',
	summary: 'Upsert one owner attribute.',
	tags: ['world'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: AttrKeyParams }, { from: 'body', schema: AttrOneBody }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'par', sends: { valor: 'x' }, answers: {} }]
} satisfies Contract;

/**
 * Ready Hono app answering PUT /cuenta/atributos/:clave.
 * Mount it with `app.route('/', upsertAttribute)`.
 */
export const upsertAttribute = defineEndpoint(UpsertAttributeContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runUpsert(ctx.user.userId, String(ctx.params['clave']), ctx.body);
});

// ── list-own-attributes.ts:  Endpoint GET /cuenta/atributos (owner attribute set read). ──
/**
 * The contract removes all doubt: session read of the owner set (all, incl. private).
 */
export const ListOwnAttributesContract = {
	path: '/cuenta/atributos',
	method: 'GET',
	summary: 'List the owner attribute set.',
	tags: ['world'],
	guards: [requireSession],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'propios', answers: [] }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /cuenta/atributos.
 * Mount it with `app.route('/', listOwnAttributes)`.
 */
export const listOwnAttributes = defineEndpoint(ListOwnAttributesContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return ownAttributes(ctx.user.userId);
});

// ── list-public-attributes.ts:  Endpoint GET /usuarios/:username/atributos (public visible-only set). ──
const UsernameParams = v.object({ username: UsernameSchema });

/**
 * The contract removes all doubt: public visible-only set.
 */
export const ListPublicAttributesContract = {
	path: '/usuarios/:username/atributos',
	method: 'GET',
	summary: 'List the public attributes of a user.',
	tags: ['world'],
	guards: [],
	I: [{ from: 'params', schema: UsernameParams }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'públicos', answers: [] }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /usuarios/:username/atributos.
 * Mount it with `app.route('/', listPublicAttributes)`.
 */
export const listPublicAttributes = defineEndpoint(ListPublicAttributesContract, async (ctx) => publicAttributes(String(ctx.params['username'])));

// ── replace-attributes.ts:  Endpoint PUT /cuenta/atributos (owner attribute set replace). ──
const AttrSetBody = v.object({ atributos: v.array(v.unknown()) });

/**
 * The contract removes all doubt: session write (origin + session), replaces the whole set.
 */
export const ReplaceAttributesContract = {
	path: '/cuenta/atributos',
	method: 'PUT',
	summary: 'Replace the owner attribute set.',
	tags: ['world'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'body', schema: AttrSetBody }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'reemplazo', sends: { atributos: [] }, answers: [] }]
} satisfies Contract;

/**
 * Ready Hono app answering PUT /cuenta/atributos.
 * Mount it with `app.route('/', replaceAttributes)`.
 */
export const replaceAttributes = defineEndpoint(ReplaceAttributesContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	let items;
	try {
		items = checkAttributeSet((ctx.body as { atributos: unknown[] }).atributos);
	} catch (e) {
		if (isFieldError(e)) throw new HTTPException(400, { message: `Datos inválidos: ${e.field}: ${e.message}` });
		throw e;
	}
	return replaceAttributeSet(ctx.user.userId, items);
});

// ── set-attribute-visibility.ts:  Endpoints PATCH /cuenta/atributos/:clave/visibilidad (visibilidad flip). ──
const AttrVisibleBody = v.object({ visible: v.unknown() });

/**
 * The contract removes all doubt: session write (origin + session), flips only visible.
 */
export const SetAttributeVisibilityContract = {
	path: '/cuenta/atributos/:clave/visibilidad',
	method: 'PATCH',
	summary: 'Change only the visibility flag.',
	tags: ['world'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: AttrKeyParams }, { from: 'body', schema: AttrVisibleBody }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'visibilidad', sends: { visible: true }, answers: {} }]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /cuenta/atributos/:clave/visibilidad.
 * Mount it with `app.route('/', setAttributeVisibility)`.
 */
export const setAttributeVisibility = defineEndpoint(SetAttributeVisibilityContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return changeAttributeVisibility(ctx.user.userId, String(ctx.params['clave']), (ctx.body as { visible?: unknown }).visible);
});
