// GENERADO por bun scripts/gen-contracts.ts — no editar a mano.
// Fuente única: backend/src/contracts/esquemas.ts (blocks marcados para espejo).
// Lo propio del frontend vive abajo, tras // @manual.

import * as v from 'valibot';
import { ACCOUNT_LIMITS, ATTRIBUTE_LIMITS } from './limits.ts';
import { fieldError } from './errors.ts';

/** Username: recorta y pide 3 a 30 caracteres. */
export const UsernameSchema = v.pipe(
	v.string(),
	v.trim(),
	v.minLength(ACCOUNT_LIMITS.username.min, 'el usuario debe medir 3 a 30 caracteres'),
	v.maxLength(ACCOUNT_LIMITS.username.max, 'el usuario debe medir 3 a 30 caracteres')
);

/** Email: recorta, minúsculas y formato. */
export const EmailSchema = v.pipe(
	v.string(),
	v.trim(),
	v.toLowerCase(),
	v.email('dirección inválida')
);

/** Clave fuerte: 8+ con mayúscula, minúscula, dígito y especial. */
/** Constante de regla (viaja al espejo frontend). */
export const STRONG_KEY = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

export const PasswordSchema = v.pipe(
	v.string(),
	v.regex(STRONG_KEY, 'la clave pide 8 caracteres con mayúscula, minúscula, dígito y especial')
);

/** Teléfono (valor no vacío): 7 a 20 caracteres del alfabeto permitido. */
export const PHONE_RE = /^[+0-9\- ()]+$/;

/** Constante de regla (viaja al espejo frontend). */
export const PHONE_MSG = 'el teléfono pide 7 a 20 caracteres con dígitos, +, espacios, guiones o paréntesis';

/** URL http/https absoluta de como mucho 500 caracteres, o URL propia
 * relativa (/medios/<uuid>) o absoluta que la contenga (MED-01). Las
 * externas se siguen aceptando para no romper fotos existentes. */
/** Constante de regla (viaja al espejo frontend). */
export const OWN_MEDIA_RE = /\/medios\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

export const PhoneValueSchema = v.pipe(
	v.string(),
	v.minLength(ACCOUNT_LIMITS.telefono.min, PHONE_MSG),
	v.maxLength(ACCOUNT_LIMITS.telefono.max, PHONE_MSG),
	v.regex(PHONE_RE, PHONE_MSG)
);

/** Bio ya recortada y no vacía: como mucho 280 caracteres. */
export const BioSchema = v.pipe(
	v.string(),
	v.maxLength(ACCOUNT_LIMITS.bio.max, 'como mucho 280 caracteres')
);

/** Dice si la URL es http/https o un /medios propio (corta javascript:/data:). */
export const isHttpUrl = (url: string): boolean => {
	const t = url.trim();
	if (t.startsWith('/medios/')) return t.length <= 500 && OWN_MEDIA_RE.test(t.split('?')[0]);
	const lower = t.toLowerCase();
	if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:'))
		return false;
	let u: URL;
	try {
		u = new URL(t);
	} catch {
		return false;
	}
	if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
	if (t.length > 500) return false;
	return true;
};

/** Valida la foto del PATCH: vacía/null la borra (null); si hay algo, URL http/https de hasta 500. */
export const PhotoUrlSchema = v.pipe(
	v.string(),
	v.maxLength(ACCOUNT_LIMITS.foto.max, 'como mucho 500 caracteres'),
	v.check(isHttpUrl, 'debe ser una URL http/https')
);

/** Atributo libre del perfil ya normalizado (clave en minúsculas). */
export type Attribute = {
	clave: string;
	valor: string;
	visible: boolean;
};

/** Clave ya normalizada (trim + minúsculas): 1 a 30 caracteres. */
export const AttributeKeySchema = v.pipe(
	v.string(),
	v.minLength(ATTRIBUTE_LIMITS.clave.min, 'de 1 a 30 caracteres'),
	v.maxLength(ATTRIBUTE_LIMITS.clave.max, 'de 1 a 30 caracteres')
);

/** Valor ya recortado: 1 a 30 caracteres. */
export const AttributeValueSchema = v.pipe(
	v.string(),
	v.minLength(ATTRIBUTE_LIMITS.valor.min, 'de 1 a 30 caracteres'),
	v.maxLength(ATTRIBUTE_LIMITS.valor.max, 'de 1 a 30 caracteres')
);

/** Normaliza la clave: trim + minúsculas (agrupa "Guiso"/"guiso", se guarda normalizada). */
export const normalizeAttributeKey = (key: string): string => {
	return key.trim().toLowerCase();
}

/** Valida el set completo: array, máx 20, tipos por item y sin claves duplicadas tras normalizar. */
export const checkAttributeSet = (items: unknown): Attribute[] => {
	if (!Array.isArray(items)) throw fieldError('atributos', 'arreglo requerido');
	if (items.length > ATTRIBUTE_LIMITS.set.max)
		throw fieldError('atributos', `máximo ${ATTRIBUTE_LIMITS.set.max} por usuario`);
	const seen = new Set<string>();
	return items.map((raw, i) => {
		const r = raw as { clave?: unknown; valor?: unknown; visible?: unknown };
		if (typeof r?.clave !== 'string' || typeof r?.valor !== 'string')
			throw fieldError(`atributos[${i}]`, 'clave y valor de texto requeridos');
		if (r.visible !== undefined && typeof r.visible !== 'boolean')
			throw fieldError(`atributos[${i}].visible`, 'booleano requerido');
		const key = normalizeAttributeKey(r.clave);
		const value = r.valor.trim();
		const rc = v.safeParse(AttributeKeySchema, key);
		if (!rc.success)
			throw fieldError(`atributos[${i}].clave`, rc.issues[0]?.message ?? 'clave inválida');
		const rv = v.safeParse(AttributeValueSchema, value);
		if (!rv.success)
			throw fieldError(`atributos[${i}].valor`, rv.issues[0]?.message ?? 'valor inválido');
		if (seen.has(key)) throw fieldError(`atributos[${i}].clave`, `duplicada (${key})`);
		seen.add(key);
		return { clave: key, valor: value, visible: (r.visible as boolean | undefined) ?? true };
	});
}

/** Valida la bio del PATCH: vacía/null la borra (null); si hay algo, 1–280 ya trimmeado. */
export const checkBio = (raw: unknown): string | null => {
	if (raw === null || raw === undefined) return null;
	if (typeof raw !== 'string') throw fieldError('bio', 'debe ser un texto');
	const val = raw.trim();
	if (!val) return null;
	const r = v.safeParse(BioSchema, val);
	if (!r.success) throw fieldError('bio', r.issues[0]?.message ?? 'bio inválida');
	return val;
}

/** Valida la foto del PATCH: vacía/null la borra (null); si hay algo, URL http/https de hasta 500. */
export const checkPhoto = (raw: unknown): string | null => {
	if (raw === null || raw === undefined) return null;
	if (typeof raw !== 'string') throw fieldError('foto_url', 'debe ser una URL http/https');
	const val = raw.trim();
	if (!val) return null;
	const r = v.safeParse(PhotoUrlSchema, val);
	if (!r.success) throw fieldError('foto_url', r.issues[0]?.message ?? 'foto inválida');
	return val;
}

/** Falla de precio: formato (no es decimal positivo de hasta 2 decimales) o rango (cero o negativo). */
export type PriceIssue = 'format' | 'range';

/** Regla única del precio (backend y frontend): normaliza, exige decimal positivo ≤2 cifras y >0. @param raw Valor crudo. @returns null si vale, la falla si no. */
export const priceIssue = (raw: unknown): PriceIssue | null => {
	if (typeof raw !== 'string') return 'format';
	const normalizado = raw.replace(/\s/g, '').replace(/\./g, '').replace(',', '.');
	if (!/^\d+(\.\d{1,2})?$/.test(normalizado)) return 'format';
	if (!Number.isFinite(Number(normalizado)) || Number(normalizado) <= 0) return 'range';
	return null;
}

// @manual
/** Primer mensaje de un esquema para un valor (el frontend lo muestra junto al campo). */
export const messageOf = (schema: v.GenericSchema, value: unknown): string | null => {
	const r = v.safeParse(schema, value);
	return r.success ? null : (r.issues[0]?.message ?? 'valor inválido');
}
