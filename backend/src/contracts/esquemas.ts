// TYPE: Contract
// ROLE: Esquemas valibot del dominio compartidos por backend y frontend.
// RESPONSIBILITY: Declarar los esquemas de cuenta, perfil, atributos y coordenadas con su mensaje único.
// DEFINED: UsernameSchema, EmailSchema, PasswordSchema, PhoneValueSchema, BioSchema, PhotoUrlSchema, AtributoItemSchema, checkAttributeSet, checkPhoto, checkBio, FieldError.

// Fuente única de las reglas hoy duplicadas: backend/src/modules/auth/contracts
// (username 3–30, email, clave fuerte, teléfono), backend/src/modules/world/
// {atributos.ts: validarSet, service.ts: validarFotoUrl+validarBio} y
// frontend/src/lib/utils/validation.ts (validateUsername/Email/Password/Phone/
// Foto/Bio). Misma regla, mismo mensaje, mismo campo en ambos lados.
// Los mensajes son los ya vigentes en la API (minúsculas rioplatenses); el
// frontend los adopta para no contradecir al backend.

import * as v from 'valibot';
import { POST_LIMITS, MESSAGE_LIMITS, ACCOUNT_LIMITS, ATTRIBUTE_LIMITS } from './limites.ts';
import { ACCOUNT_TYPE, SEX } from './enums.ts';
import { DocInput } from './doc.ts';

/** Error de regla con campo: el backend lo envuelve en HTTPException 400
 *  (`Datos inválidos: {campo}: {mensaje}`) y el frontend muestra `mensaje`.
 *  Sin clase: fábrica + predicado (misma identidad por marca propia). */
export type FieldError = Error & { field: string };
/** Constante de regla (viaja al espejo frontend). */
export const FIELD_MARK = 'isFieldError';
/** Crea un error de regla con su campo.
 * @param field campo que falló.
 * @param message motivo en rioplatense.
 * @returns el FieldError listo para envolver en 400. */
export const fieldError = (field: string, message: string): FieldError =>
	Object.assign(new Error(message), { name: 'FieldError', field, [FIELD_MARK]: true });
/** Dice si el valor es un FieldError de `fieldError`.
 * @param e valor a revisar.
 * @returns true si lleva la marca propia de FieldError. */
export const isFieldError = (e: unknown): e is FieldError =>
	e instanceof Error && (e as unknown as Record<string, unknown>)[FIELD_MARK] === true;

const str = (min: number, max: number, msg: string) =>
	v.pipe(v.string(), v.minLength(min, msg), v.maxLength(max, msg));

/** URL http/https absoluta de como mucho 500 caracteres, o URL propia
 * relativa (/medios/<uuid>) o absoluta que la contenga (MED-01). Las
 * externas se siguen aceptando para no romper fotos existentes. */
/** Constante de regla (viaja al espejo frontend). */
export const OWN_MEDIA_RE = /\/medios\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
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

const PostItemInputSchema = v.object({
	kind: v.string(),
	label: v.optional(v.string()),
	data: v.optional(v.unknown(), {})
});

/** Optional title: missing or blank means no title; any text asks 3 to 120. */
export const OptionalTitle = v.pipe(
	v.string(),
	v.maxLength(POST_LIMITS.title.max, 'el título debe medir 120 como máximo'),
	v.check(
		(t) => t.trim().length === 0 || t.trim().length >= POST_LIMITS.title.min,
		'el título debe medir 3 a 120 caracteres'
	)
);

/** Entrada validada para crear una posta. */
export const CreatePostInput = v.object({
	canal: v.optional(v.pipe(v.string(), v.minLength(1, 'el canal es obligatorio'))),
	doc: DocInput,
	tag: v.optional(v.string()),
	regla_resolucion: v.optional(v.string()),
	items: v.optional(v.array(PostItemInputSchema)),
	estilo: v.optional(v.unknown()),
	ocultos: v.optional(v.pipe(v.array(v.string()), v.maxLength(50, 'como máximo 50')))
});

/** Entrada validada para editar una posta (todo opcional). */
export const EditPostInput = v.object({
	canal: v.optional(v.pipe(v.string(), v.minLength(1, 'el canal es obligatorio'))),
	doc: v.optional(DocInput),
	tag: v.optional(v.string()),
	precio: v.optional(v.pipe(v.string(), v.maxLength(POST_LIMITS.title.max, 'precio debe medir 1 a 120 caracteres'))),
	lugar: v.optional(v.pipe(v.string(), v.maxLength(POST_LIMITS.title.max, 'lugar debe medir 1 a 120 caracteres'))),
	flex_price: v.optional(v.unknown()),
	disponible: v.optional(v.unknown()),
	visibilidad: v.optional(v.string()),
	estilo: v.optional(v.unknown()),
	ocultos: v.optional(v.pipe(v.array(v.string()), v.maxLength(50, 'como máximo 50'))),
	modo_evento: v.optional(v.unknown()),
	fecha_evento: v.optional(v.unknown())
});

/** Entrada validada para un mensaje del chat (cuerpo 1–1000; parent_id opcional para responder en hilo POST-14). */
export const CreateMessageInput = v.object({
	cuerpo: str(
		MESSAGE_LIMITS.cuerpo.min,
		MESSAGE_LIMITS.cuerpo.max,
		'el cuerpo debe medir 1 a 1000 caracteres'
	),
	parent_id: v.optional(v.pipe(v.string(), v.uuid('el padre debe ser un UUID válido')))
});

/** Audio propio opcional (/medios/<uuid>): voz del micrófono en directos (SOC-13). */
export const MediaUrlSchema = v.optional(
	v.pipe(v.string(), v.maxLength(500, 'como mucho 500 caracteres'), v.regex(OWN_MEDIA_RE, 'debe ser un audio subido a /medios/'))
);

/** Entrada de directo (SOC-13): texto opcional si hay audio del micrófono; al menos uno de los dos. */
export const DirectMessageInput = v.pipe(
	v.object({
		cuerpo: str(0, MESSAGE_LIMITS.cuerpo.max, 'el cuerpo admite como mucho 1000 caracteres'),
		media_url: MediaUrlSchema
	}),
	v.check((o) => o.cuerpo.trim().length > 0 || o.media_url !== undefined, 'el mensaje pide texto o audio')
);

/** Entrada validada para proponer un encuentro (lugar y cuándo). */
export const MeetupInput = v.object({
	lugar: str(
		MESSAGE_LIMITS.meetup.min,
		MESSAGE_LIMITS.meetup.max,
		'lugar y cuándo deben medir 1 a 200 caracteres'
	),
	cuando: str(
		MESSAGE_LIMITS.meetup.min,
		MESSAGE_LIMITS.meetup.max,
		'lugar y cuándo deben medir 1 a 200 caracteres'
	)
});

// Cuenta: username, email, clave, teléfono, sexo y tipo de cuenta.
// Antes en backend/src/modules/auth/contracts/register.ts con estos mismos
// mensajes; el frontend validaba a mano con otros textos.

/** Slug de grupo en params: no vacío (C3: 14 endpoints comparten forma). */
export const SlugParam = v.pipe(v.string(), v.minLength(1));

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
export const PhoneValueSchema = v.pipe(
	v.string(),
	v.minLength(ACCOUNT_LIMITS.telefono.min, PHONE_MSG),
	v.maxLength(ACCOUNT_LIMITS.telefono.max, PHONE_MSG),
	v.regex(PHONE_RE, PHONE_MSG)
);

/** Sexo y tipo de cuenta del alta (enums únicos). */
export const SexSchema = v.picklist([...SEX], 'el sexo vale masculino, femenino u otro');
export const AccountTypeSchema = v.picklist([...ACCOUNT_TYPE], 'el tipo de cuenta vale persona o empresa');

// Perfil: bio y foto. Vacío/null la borra (semántica PATCH: checkBio/Foto
// devuelven null); si hay algo, se valida con BioSchema/PhotoUrlSchema.
// Antes en backend/src/modules/world/service.ts (validarBio/validarFotoUrl).

/** Bio ya recortada y no vacía: como mucho 280 caracteres. */
export const BioSchema = v.pipe(
	v.string(),
	v.maxLength(ACCOUNT_LIMITS.bio.max, 'como mucho 280 caracteres')
);

/** Valida la foto del PATCH: vacía/null la borra (null); si hay algo, URL http/https de hasta 500. */
export const PhotoUrlSchema = v.pipe(
	v.string(),
	v.maxLength(ACCOUNT_LIMITS.foto.max, 'como mucho 500 caracteres'),
	v.check(isHttpUrl, 'debe ser una URL http/https')
);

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

// Atributos libres del perfil (PUT /cuenta/atributos).
// Antes doble validación: Valibot en el controlador y validarSet a mano en
// backend/src/modules/world/atributos.ts. Ahora una sola: el controlador
// recibe el array crudo y checkAttributeSet lo valida y normaliza.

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

/** Valida la clave de atributo (1 a 30 ya normalizada). */
export const checkMapKey = (raw: unknown): string => {
	if (typeof raw !== 'string') throw fieldError('clave', 'de 1 a 30 caracteres');
	const c = normalizeAttributeKey(raw);
	const r = v.safeParse(AttributeKeySchema, c);
	if (!r.success) throw fieldError('clave', r.issues[0]?.message ?? 'clave inválida');
	return c;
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
