// TYPE: Functional
// ROLE: Validacion de alta y edicion: items, precio, lugar y ocultos.
import { Doc } from '../../../contracts/doc.ts';
import { CURRENCIES, POST_LIMITS, POST_VISIBILITY_LEVELS, PhotoUrlSchema, priceIssue } from '../../../contracts/index.ts';
import { orm } from '../../../db.ts';
import { users } from '../../../schema/auth.ts';
import { groupMembers, groups } from '../../../schema/groups.ts';
import { links } from '../../../schema/social.ts';
import { and, eq, inArray, or, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── post-validation.ts:  Validación de alta/edición de postas. ──
const ITEM_KINDS = ['date', 'url', 'image', 'attribute'];

// Falla 400 con el campo puntual (items[i].data.campo) para que el
// formulario marque el renglón exacto. Usa el contrato compartido
// (FUND-02): FotoUrl de backend/src/contracts, no rangos a mano.
const campo = (i: number, sub: string, motivo: string): never => {
	throw new HTTPException(400, {
		message: 'Datos inválidos: ' + `items[${i}].data.${sub}: ${ motivo}`,
		cause: { field: `items[${i}].data.${sub}` }
	});
}

const isValidHttpUrl = (url: string): boolean => {
	const r = v.safeParse(PhotoUrlSchema, url);
	return r.success;
}

/**
 * Valida la forma de los items (kinds, precio/moneda, fecha, url).
 * Sin renglones obligatorios: precio, zona y fecha son opcionales.
 * @param items Renglones a validar.
 * @throws HTTPException 400 si algo no cumple.
 */
/** Símbolo exportado `validateItems`. */
export const validateItems = (items: Array<{ kind: string; data: unknown }>): void => {
	for (let i = 0; i < items.length; i++) {
		const it = items[i]!;
		if (!ITEM_KINDS.includes(it.kind))
			throw new HTTPException(400, {
				message: 'Datos inválidos: ' + `items[${i}].kind: kind desconocido: ${it.kind}`,
				cause: { field: `items[${i}].kind` }
			});
		const d = (it.data !== null && typeof it.data === 'object' ? it.data : {}) as Record<
			string,
			unknown
		>;
		if (it.kind === 'attribute') {
			if (typeof d['key'] !== 'string' || !(d['key'] as string).trim())
				campo(i, 'key', 'clave requerida');
			if (d['value'] === undefined || d['value'] === null || String(d['value']).trim() === '')
				campo(i, 'valor', 'valor requerido');
			const key = (d['key'] as string).trim();
			const val = String(d['value']).trim();
			if (key === 'precio') {
				const issue = priceIssue(val);
				if (issue === 'format') campo(i, 'value', 'el precio es decimal positivo de hasta 2 decimales');
				else if (issue === 'range') campo(i, 'value', 'el precio debe ser un número mayor a 0');
			}
			if (key === 'moneda') {
				if (!(CURRENCIES as readonly string[]).includes(val))
					campo(i, 'value', `la moneda vale ${(CURRENCIES as readonly string[]).join(', ')}`);
			}
		} else if (it.kind === 'date') {
			if (typeof d['start'] !== 'string' || !d['start'].trim())
				campo(i, 'start', 'fecha de inicio requerida');
			if (Number.isNaN(Date.parse(d['start'] as string)))
				campo(i, 'start', 'fecha inválida');
		} else {
			if (typeof d['url'] !== 'string' || !d['url'].trim())
				campo(i, 'url', 'url requerida');
			if (!isValidHttpUrl((d['url'] as string).trim()))
				campo(i, 'url', 'debe ser una URL http/https');
		}
	}
}
// Coerce estricta a boolean: true/false, "true"/"1" y 1; resto es 400.
/**
 * Coerce estricta a booleano (true/false, "true"/"1"/1 y sus falsos).
 * @param nombre Campo (para el error).
 * @param v Valor crudo.
 * @returns Booleano.
 * @throws HTTPException 400 si no es convertible.
 */
/** Símbolo exportado `coerceBoolean`. */
export const coerceBoolean = (nombre: string, v: unknown): boolean => {
	if (v === true || v === 'true' || v === '1' || v === 1) return true;
	if (v === false || v === 'false' || v === '0' || v === 0) return false;
	throw new HTTPException(400, {
		message: 'Datos inválidos: ' + `${ nombre} vale true o false`,
		cause: { field: nombre }
	});
}

/**
 * Entrada cruda para crear una posta (sin HTTP).
 */
export type CreatePostRaw = {
	canal?: string;
	doc: Doc;
	tag?: string | null;
	regla_resolucion?: string | null;
	precio?: string | null;
	lugar?: string | null;
	flex_price?: unknown;
	disponible?: unknown;
	items?: Array<{ kind: string; label?: string; data: unknown }>;
	estilo?: unknown;
	grupo_slug?: string | null;
	grupo_id?: string | null;
	ocultos?: unknown;
}

// Texto libre 1–120 para precio/lugar; null/vacío lo borra.
/** Símbolo exportado `validatePricePlace`. */
export const validatePricePlace = (nombre: string, v: unknown): string | null => {
	if (v === undefined || v === null) return null;
	const t = String(v).trim();
	if (!t) return null;
	if (t.length > POST_LIMITS.title.max)
		throw new HTTPException(400, { message: 'Datos inválidos: ' + `${ nombre} debe medir 1 a 120 caracteres`, cause: { field: nombre } });
	return t;
}

// Niveles PRIV-01 (única lista: vive en contracts/post.ts, nadie la copia).
/**
 * Niveles de visibilidad de postas (lista única de PRIV-01).
 */
export const VISIBILIDADES = POST_VISIBILITY_LEVELS;

// Propósito: validar el nivel al crear/editar; si falla, 400 con campo.
// PRIV-02 no existe: sin ajustes → default publica (comentario, no lectura).
/**
 * Valida el nivel de visibilidad al crear/editar.
 * @param v Valor crudo.
 * @returns Nivel válido.
 * @throws HTTPException 400 si no es un nivel conocido.
 */
/** Símbolo exportado `validateVisibility`. */
export const validateVisibility = (v: unknown): string => {
	const s = typeof v === 'string' ? v.trim() : '';
	if (!(VISIBILIDADES as readonly string[]).includes(s))
		throw new HTTPException(400, { message: 'Datos inválidos: visibilidad: vale publica, seguidores, cercanos, grupo, personalizada, solo_yo, amigos, mejores o pareja', cause: { field: 'visibilidad' } });
	return s;
}

/** Vínculos que cuentan como relación explícita para excluir (cualquier estado). */
const LINK_TYPES = ['sigue', 'cercano', 'amistad', 'mejor', 'pareja'] as const;

/**
 * Resuelve excluidos a ids (usernames con vínculo o slugs de grupos propios).
 * @param authorId Autor. @param raw Usernames y/o slugs de grupo.
 */
export const resolveOcultos = async (authorId: string, raw: unknown): Promise<string[]> => {
	if (raw === undefined || raw === null) return [];
	if (!Array.isArray(raw)) throw new HTTPException(400, { message: 'Datos inválidos: ocultos: lista de usuarios o grupos', cause: { field: 'ocultos' } });
	const names = [...new Set(raw.map((u) => String(u).trim().toLowerCase().replace(/^@+/, '')).filter(Boolean))];
	if (names.length === 0) return [];
	if (names.length > POST_LIMITS.ocultos.max) throw new HTTPException(400, { message: 'Datos inválidos: ocultos: como máximo 50', cause: { field: 'ocultos' } });
	const found = await orm()
		.select({ id: users.id, username: users.username })
		.from(users)
		.where(and(inArray(sql`lower(${users.username})`, names), eq(users.deleted, false)));
	const byName = new Map(found.map((u) => [u.username.toLowerCase(), u.id]));
	const remaining = names.filter((n) => !byName.has(n));
	const bySlug = new Map<string, string>();
	if (remaining.length > 0) {
		const mine = await orm()
			.select({ slug: sql<string>`lower(${groups.slug})`, id: groups.id })
			.from(groupMembers)
			.innerJoin(groups, eq(groups.id, groupMembers.groupId))
			.where(and(eq(groupMembers.userId, authorId), eq(groupMembers.status, 'activo'), inArray(sql`lower(${groups.slug})`, remaining)));
		for (const g of mine) bySlug.set(g.slug, g.id);
	}
	for (const n of names) {
		if (!byName.has(n) && !bySlug.has(n))
			throw new HTTPException(400, { message: `Datos inválidos: ocultos: ${n} no existe o no es un grupo tuyo`, cause: { field: 'ocultos' } });
	}
	const ids = names.filter((n) => byName.has(n)).map((n) => byName.get(n)!);
	if (ids.length > 0) {
		const rows = await orm()
			.select({ o: links.originId, d: links.destinationId })
			.from(links)
			.where(
				and(
					or(
						and(eq(links.originId, authorId), inArray(links.destinationId, ids)),
						and(inArray(links.originId, ids), eq(links.destinationId, authorId))
					),
					inArray(links.type, [...LINK_TYPES])
				)
			);
		const related = new Set<string>();
		for (const v of rows) related.add(v.o === authorId ? v.d : v.o);
		for (const n of names) {
			const id = byName.get(n);
			if (id && !related.has(id))
				throw new HTTPException(400, { message: `Datos inválidos: ocultos: ${n} no tiene relación con vos`, cause: { field: 'ocultos' } });
		}
	}
	const groupIds = names.filter((n) => bySlug.has(n)).map((n) => bySlug.get(n)!);
	if (groupIds.length > 0) {
		const members = await orm()
			.select({ id: groupMembers.userId })
			.from(groupMembers)
			.where(and(inArray(groupMembers.groupId, groupIds), eq(groupMembers.status, 'activo')));
		for (const m of members) if (m.id !== authorId) ids.push(m.id);
	}
	return [...new Set(ids)];
}
