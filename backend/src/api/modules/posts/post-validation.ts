// TYPE: Functional
// ROLE: Validación de alta/edición de postas.
// RESPONSIBILITY: Items, precio, visibilidad, ocultos y tipos crudos.
// MAIN OPERATION: validateItems, validateVisibility, resolveOcultos.

import { and, inArray, eq, sql } from "drizzle-orm";
import * as v from 'valibot';
import { HTTPException } from "hono/http-exception";
import { PhotoUrlSchema, CURRENCIES, POST_LIMITS, POST_VISIBILITY_LEVELS, priceIssue, OPERACIONES_MERCADO } from "../../../contracts/index.ts";
import type { Doc } from "../../../contracts/doc.ts";
import { users } from '../../../schema/auth.ts';
import { links } from '../../../schema/social.ts';
import { orm } from "../../../db.ts";

const ITEM_KINDS = ['date', 'url', 'image', 'attribute'];

// Falla 400 con el campo puntual (items[i].data.campo) para que el
// formulario marque el renglón exacto. Usa el esquema compartido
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
 * Valida los items contra el esquema de la plantilla (kinds, precio/moneda, requeridos).
 * @param items Renglones a validar.
 * @param esquema Esquema de la plantilla.
 * @param canal Canal (mercado exige precio, moneda, operación y foto).
 * @throws HTTPException 400 si algo no cumple.
 */
/** Símbolo exportado `validateItems`. */
export const validateItems = (
	items: Array<{ kind: string; data: unknown }>,
	esquema: Array<{ kind: string; key: string; required: boolean }>,
	canal?: string
): void => {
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
	for (const req of esquema.filter((r) => r.required)) {
		// Todo renglón obligatorio se exige por kind+key (precio, zona, fecha:
		// basta cualquier atributo ya no vale, la clave tiene que estar).
		const tiene = items.some(
			(it) =>
				it.kind === req.kind &&
				((it.data as Record<string, unknown> | null)?.['key'] as string)?.trim?.() === req.key
		);
		if (!tiene) {
			throw new HTTPException(400, {
				message: 'Datos inválidos: ' + `items: falta el renglón obligatorio ${req.key} (${req.kind})`,
				cause: { field: 'items' }
			});
		}
	}
	if (canal === 'mercado') {
		const attrs = new Map(
			items
				.filter((it) => it.kind === 'attribute')
				.map((it) => {
					const d = (it.data as Record<string, unknown>) ?? {};
					return [String(d['key'] ?? '').trim(), String(d['value'] ?? '').trim()];
				})
		);
		if (!attrs.has('precio'))
			throw new HTTPException(400, {
				message: 'Datos inválidos: items: el mercado pide el renglón precio',
				cause: { field: 'items' }
			});
		if (!attrs.has('moneda'))
			throw new HTTPException(400, {
				message: 'Datos inválidos: items: el mercado pide el renglón moneda',
				cause: { field: 'items' }
			});
		const op = attrs.get('operacion') ?? '';
		if (!(OPERACIONES_MERCADO as readonly string[]).includes(op))
			throw new HTTPException(400, {
				message: 'Datos inválidos: items: la operación vale compra, venta, permuta, servicio o trabajo',
				cause: { field: 'items' }
			});
		const tieneFoto = items.some((it) => it.kind === 'image');
		if (!tieneFoto)
			throw new HTTPException(400, {
				message: 'Datos inválidos: items: el mercado pide una foto',
				cause: { field: 'items' }
			});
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

/**
 * Resuelve excluidos de visibilidad personalizada a ids.
 * @param authorId Autor. @param raw Usernames.
 */
export const resolveOcultos = async (authorId: string, raw: unknown): Promise<string[]> => {
	if (raw === undefined || raw === null) return [];
	if (!Array.isArray(raw)) throw new HTTPException(400, { message: 'Datos inválidos: ocultos: lista de usuarios', cause: { field: 'ocultos' } });
	const names = [...new Set(raw.map((u) => String(u).trim().toLowerCase()).filter(Boolean))];
	if (names.length === 0) return [];
	const found = await orm()
		.select({ id: users.id, username: users.username })
		.from(users)
		.where(and(inArray(sql`lower(${users.username})`, names), eq(users.deleted, false)));
	const byName = new Map(found.map((u) => [u.username.toLowerCase(), u.id]));
	for (const n of names) {
		if (!byName.has(n)) throw new HTTPException(400, { message: `Datos inválidos: ocultos: ${n} no existe`, cause: { field: 'ocultos' } });
	}
	const ids = names.map((n) => byName.get(n)!);
	const segs = await orm()
		.select({ id: links.destinationId })
		.from(links)
		.where(and(eq(links.originId, authorId), eq(links.type, 'sigue'), eq(links.status, 'aceptado'), inArray(links.destinationId, ids)));
	const segSet = new Set(segs.map((s) => s.id));
	for (const n of names) {
		if (!segSet.has(byName.get(n)!)) throw new HTTPException(400, { message: `Datos inválidos: ocultos: ${n} no es un amigo`, cause: { field: 'ocultos' } });
	}
	return ids;
}
