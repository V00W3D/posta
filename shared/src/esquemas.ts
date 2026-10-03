// TYPE: Contract
// ROLE: Esquemas valibot del dominio compartidos por backend y frontend.
// RESPONSIBILITY: Declarar los esquemas de cuenta, perfil, atributos, coordenadas y paginación con su mensaje único.
// DEFINED: UsernameSchema, EmailSchema, ClaveSchema, TelefonoValorSchema, BioSchema, FotoUrlSchema, AtributoItemSchema, chequearAtributosSet, chequearFoto, chequearBio, LatSchema, LngSchema, normalizarPaginacion, ErrorCampo, aErrorValidacion, chequearSinExtras.

// Fuente única de las reglas hoy duplicadas: backend/src/modules/auth/contracts
// (username 3–30, email, clave fuerte, teléfono), backend/src/modules/world/
// {atributos.ts: validarSet, service.ts: validarFotoUrl+validarBio} y
// frontend/src/lib/utils/validation.ts (validateUsername/Email/Password/Phone/
// Foto/Bio). Misma regla, mismo mensaje, mismo campo en ambos lados.
// Los mensajes son los ya vigentes en la API (minúsculas rioplatenses); el
// frontend los adopta para no contradecir al backend.

import * as v from 'valibot';
import { POSTA_LIMITS, MENSAJE_LIMITS, CUENTA_LIMITS, ATRIBUTO_LIMITS, PAGINACION_LIMITS, BUSQUEDA_LIMITS } from './limites.ts';
import { errorValidacion, type ErrorValidacion } from './errores.ts';
import { TIPO_CUENTA, SEXO } from './enums.ts';

/** Error de regla con campo: el backend lo envuelve en HTTPException 400
 *  (`Datos inválidos: {campo}: {mensaje}`) y el frontend muestra `mensaje`.
 *  Sin clase: fábrica + predicado (misma identidad por marca propia). */
export type ErrorCampo = Error & { campo: string };
const MARCA_CAMPO = 'esErrorCampo';
export const errorCampo = (campo: string, mensaje: string): ErrorCampo =>
	Object.assign(new Error(mensaje), { name: 'ErrorCampo', campo, [MARCA_CAMPO]: true });
export const esErrorCampo = (e: unknown): e is ErrorCampo =>
	e instanceof Error && (e as unknown as Record<string, unknown>)[MARCA_CAMPO] === true;

const str = (min: number, max: number, msg: string) =>
	v.pipe(v.string(), v.minLength(min, msg), v.maxLength(max, msg));
const rango = (min: number, max: number, msg: string) =>
	v.pipe(v.number(), v.minValue(min, msg), v.maxValue(max, msg));

/** URL http/https absoluta de como mucho 500 caracteres, o URL propia
 * relativa (/medios/<uuid>) o absoluta que la contenga (MED-01). Las
 * externas se siguen aceptando para no romper fotos existentes. */
const MEDIOS_PROPIOS_RE = /\/medios\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
export const esUrlHttp = (url: string): boolean => {
	const t = url.trim();
	if (t.startsWith('/medios/')) return t.length <= 500 && MEDIOS_PROPIOS_RE.test(t.split('?')[0]);
	const baja = t.toLowerCase();
	if (baja.startsWith('javascript:') || baja.startsWith('data:') || baja.startsWith('vbscript:'))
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

const PostaItemInputSchema = v.object({
	kind: v.string(),
	label: v.optional(v.string()),
	data: v.optional(v.unknown(), {})
});

export const CrearPostaInput = v.object({
	categoria: v.pipe(v.string(), v.minLength(1, 'la categoría es obligatoria')),
	titulo: str(
		POSTA_LIMITS.titulo.min,
		POSTA_LIMITS.titulo.max,
		'el título mide 3 a 120 caracteres'
	),
	cuerpo: v.optional(
		v.pipe(v.string(), v.maxLength(POSTA_LIMITS.cuerpo.max, 'el cuerpo mide 2000 como máximo'))
	),
	tag: v.optional(v.string()),
	foto: v.optional(v.pipe(v.string(), v.check(esUrlHttp, 'la foto tiene que ser una URL válida'))),
	zone: v.optional(v.string()),
	lat: v.optional(rango(POSTA_LIMITS.lat.min, POSTA_LIMITS.lat.max, 'lat fuera de rango')),
	lng: v.optional(rango(POSTA_LIMITS.lng.min, POSTA_LIMITS.lng.max, 'lng fuera de rango')),
	regla_resolucion: v.optional(v.string()),
	items: v.optional(v.array(PostaItemInputSchema)),
	estilo: v.optional(v.unknown())
});

export const EditarPostaInput = v.object({
	categoria: v.optional(v.pipe(v.string(), v.minLength(1, 'la categoría es obligatoria'))),
	titulo: v.optional(
		str(POSTA_LIMITS.titulo.min, POSTA_LIMITS.titulo.max, 'el título mide 3 a 120 caracteres')
	),
	cuerpo: v.optional(
		v.pipe(v.string(), v.maxLength(POSTA_LIMITS.cuerpo.max, 'el cuerpo mide 2000 como máximo'))
	),
	tag: v.optional(v.string()),
	foto: v.optional(v.pipe(v.string(), v.check(esUrlHttp, 'la foto tiene que ser una URL válida'))),
	zone: v.optional(v.string()),
	lat: v.optional(rango(POSTA_LIMITS.lat.min, POSTA_LIMITS.lat.max, 'lat fuera de rango')),
	lng: v.optional(rango(POSTA_LIMITS.lng.min, POSTA_LIMITS.lng.max, 'lng fuera de rango')),
	precio: v.optional(v.pipe(v.string(), v.maxLength(POSTA_LIMITS.titulo.max, 'precio mide 1 a 120 caracteres'))),
	lugar: v.optional(v.pipe(v.string(), v.maxLength(POSTA_LIMITS.titulo.max, 'lugar mide 1 a 120 caracteres'))),
	flex_price: v.optional(v.unknown()),
	disponible: v.optional(v.unknown()),
	visibilidad: v.optional(v.string()),
	estilo: v.optional(v.unknown())
});

export const CrearMensajeInput = v.object({
	cuerpo: str(
		MENSAJE_LIMITS.cuerpo.min,
		MENSAJE_LIMITS.cuerpo.max,
		'el cuerpo mide 1 a 1000 caracteres'
	)
});

export const EncuentroInput = v.object({
	lugar: str(
		MENSAJE_LIMITS.encuentro.min,
		MENSAJE_LIMITS.encuentro.max,
		'lugar y cuándo miden 1 a 200 caracteres'
	),
	cuando: str(
		MENSAJE_LIMITS.encuentro.min,
		MENSAJE_LIMITS.encuentro.max,
		'lugar y cuándo miden 1 a 200 caracteres'
	)
});

// Cuenta: username, email, clave, teléfono, sexo y tipo de cuenta.
// Antes en backend/src/modules/auth/contracts/register.ts con estos mismos
// mensajes; el frontend validaba a mano con otros textos.

/** Username: recorta y pide 3 a 30 caracteres. */
export const UsernameSchema = v.pipe(
	v.string(),
	v.trim(),
	v.minLength(CUENTA_LIMITS.username.min, 'el usuario mide 3 a 30 caracteres'),
	v.maxLength(CUENTA_LIMITS.username.max, 'el usuario mide 3 a 30 caracteres')
);

/** Email: recorta, minúsculas y formato. */
export const EmailSchema = v.pipe(
	v.string(),
	v.trim(),
	v.toLowerCase(),
	v.email('dirección inválida')
);

/** Clave fuerte: 8+ con mayúscula, minúscula, dígito y especial. */
const CLAVE_FUERTE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
export const ClaveSchema = v.pipe(
	v.string(),
	v.regex(CLAVE_FUERTE, 'la clave pide 8 caracteres con mayúscula, minúscula, dígito y especial')
);

/** Teléfono (valor no vacío): 7 a 20 caracteres del alfabeto permitido. */
export const TELEFONO_RE = /^[+0-9\- ()]+$/;
const TELEFONO_MSG = 'el teléfono pide 7 a 20 caracteres con dígitos, +, espacios, guiones o paréntesis';
export const TelefonoValorSchema = v.pipe(
	v.string(),
	v.minLength(CUENTA_LIMITS.telefono.min, TELEFONO_MSG),
	v.maxLength(CUENTA_LIMITS.telefono.max, TELEFONO_MSG),
	v.regex(TELEFONO_RE, TELEFONO_MSG)
);

/** Sexo y tipo de cuenta del alta (enums únicos). */
export const SexoSchema = v.picklist([...SEXO], 'el sexo vale masculino, femenino u otro');
export const TipoCuentaSchema = v.picklist([...TIPO_CUENTA], 'el tipo de cuenta vale persona o empresa');

// Perfil: bio y foto. Vacío/null la borra (semántica PATCH: chequearBio/Foto
// devuelven null); si hay algo, se valida con BioSchema/FotoUrlSchema.
// Antes en backend/src/modules/world/service.ts (validarBio/validarFotoUrl).

/** Bio ya recortada y no vacía: como mucho 280 caracteres. */
export const BioSchema = v.pipe(
	v.string(),
	v.maxLength(CUENTA_LIMITS.bio.max, 'como mucho 280 caracteres')
);

/** Valida la foto del PATCH: vacía/null la borra (null); si hay algo, URL http/https de hasta 500. */
export const FotoUrlSchema = v.pipe(
	v.string(),
	v.maxLength(CUENTA_LIMITS.foto.max, 'como mucho 500 caracteres'),
	v.check(esUrlHttp, 'tiene que ser una URL http/https')
);

/** Valida la bio del PATCH: vacía/null la borra (null); si hay algo, 1–280 ya trimmeado. */
export const chequearBio = (raw: unknown): string | null => {
	if (raw === null || raw === undefined) return null;
	if (typeof raw !== 'string') throw errorCampo('bio', 'tiene que ser un texto');
	const val = raw.trim();
	if (!val) return null;
	const r = v.safeParse(BioSchema, val);
	if (!r.success) throw errorCampo('bio', r.issues[0]?.message ?? 'bio inválida');
	return val;
}

/** Valida la foto del PATCH: vacía/null la borra (null); si hay algo, URL http/https de hasta 500. */
export const chequearFoto = (raw: unknown): string | null => {
	if (raw === null || raw === undefined) return null;
	if (typeof raw !== 'string') throw errorCampo('foto_url', 'tiene que ser una URL http/https');
	const val = raw.trim();
	if (!val) return null;
	const r = v.safeParse(FotoUrlSchema, val);
	if (!r.success) throw errorCampo('foto_url', r.issues[0]?.message ?? 'foto inválida');
	return val;
}

// Atributos libres del perfil (PUT /cuenta/atributos).
// Antes doble validación: Valibot en el controlador y validarSet a mano en
// backend/src/modules/world/atributos.ts. Ahora una sola: el controlador
// recibe el array crudo y chequearAtributosSet lo valida y normaliza.

export type Atributo = {
	clave: string;
	valor: string;
	visible: boolean;
};

/** Clave ya normalizada (trim + minúsculas): 1 a 30 caracteres. */
export const ClaveAtributoSchema = v.pipe(
	v.string(),
	v.minLength(ATRIBUTO_LIMITS.clave.min, 'de 1 a 30 caracteres'),
	v.maxLength(ATRIBUTO_LIMITS.clave.max, 'de 1 a 30 caracteres')
);

/** Valor ya recortado: 1 a 30 caracteres. */
export const ValorAtributoSchema = v.pipe(
	v.string(),
	v.minLength(ATRIBUTO_LIMITS.valor.min, 'de 1 a 30 caracteres'),
	v.maxLength(ATRIBUTO_LIMITS.valor.max, 'de 1 a 30 caracteres')
);

/** Normaliza la clave: trim + minúsculas (agrupa "Guiso"/"guiso", se guarda normalizada). */
export const normalizarClaveAtributo = (clave: string): string => {
	return clave.trim().toLowerCase();
}

/** Valida el set completo: array, máx 20, tipos por item y sin claves duplicadas tras normalizar. */
export const chequearAtributosSet = (items: unknown): Atributo[] => {
	if (!Array.isArray(items)) throw errorCampo('atributos', 'arreglo requerido');
	if (items.length > ATRIBUTO_LIMITS.set.max)
		throw errorCampo('atributos', `máximo ${ATRIBUTO_LIMITS.set.max} por usuario`);
	const vistos = new Set<string>();
	return items.map((raw, i) => {
		const r = raw as { clave?: unknown; valor?: unknown; visible?: unknown };
		if (typeof r?.clave !== 'string' || typeof r?.valor !== 'string')
			throw errorCampo(`atributos[${i}]`, 'clave y valor de texto requeridos');
		if (r.visible !== undefined && typeof r.visible !== 'boolean')
			throw errorCampo(`atributos[${i}].visible`, 'booleano requerido');
		const clave = normalizarClaveAtributo(r.clave);
		const valor = r.valor.trim();
		const rc = v.safeParse(ClaveAtributoSchema, clave);
		if (!rc.success)
			throw errorCampo(`atributos[${i}].clave`, rc.issues[0]?.message ?? 'clave inválida');
		const rv = v.safeParse(ValorAtributoSchema, valor);
		if (!rv.success)
			throw errorCampo(`atributos[${i}].valor`, rv.issues[0]?.message ?? 'valor inválido');
		if (vistos.has(clave)) throw errorCampo(`atributos[${i}].clave`, `duplicada (${clave})`);
		vistos.add(clave);
		return { clave, valor, visible: (r.visible as boolean | undefined) ?? true };
	});
}

/** Valida la clave del filtro del mapa (GET /mapa/valores?clave=): 1 a 30 ya normalizada. */
export const chequearClaveMapa = (raw: unknown): string => {
	if (typeof raw !== 'string') throw errorCampo('clave', 'de 1 a 30 caracteres');
	const c = normalizarClaveAtributo(raw);
	const r = v.safeParse(ClaveAtributoSchema, c);
	if (!r.success) throw errorCampo('clave', r.issues[0]?.message ?? 'clave inválida');
	return c;
}

// Coordenadas y paginación: LatSchema/LngSchema con los rangos de POSTA_LIMITS
// (mismo mensaje que CrearPostaInput) y normalizarPaginacion con los topes de
// PAGINACION_LIMITS (feed 20/50, cartelera 100/200 según el listado).

/** Latitud en rango (-90 a 90). */
export const LatSchema = v.pipe(
	v.number(),
	v.minValue(POSTA_LIMITS.lat.min, 'lat fuera de rango'),
	v.maxValue(POSTA_LIMITS.lat.max, 'lat fuera de rango')
);

/** Longitud en rango (-180 a 180). */
export const LngSchema = v.pipe(
	v.number(),
	v.minValue(POSTA_LIMITS.lng.min, 'lng fuera de rango'),
	v.maxValue(POSTA_LIMITS.lng.max, 'lng fuera de rango')
);

export type BasePaginacion = keyof typeof PAGINACION_LIMITS;

/** Acota limit/offset de un listado: enteros, limit 1–máximo, offset ≥ 0. */
export const normalizarPaginacion = (
	rawLimit: unknown,
	rawOffset: unknown,
	base: BasePaginacion = 'feed'
): { limit: number; offset: number } => {
	const cfg = PAGINACION_LIMITS[base];
	const nLimit = Number(rawLimit ?? cfg.defecto);
	const nOffset = Number(rawOffset ?? 0);
	const limit = Number.isFinite(nLimit)
		? Math.min(cfg.maximo, Math.max(1, Math.floor(nLimit)))
		: cfg.defecto;
	const offset = Number.isFinite(nOffset) ? Math.max(0, Math.floor(nOffset)) : 0;
	return { limit, offset };
}

/** Primer mensaje de un esquema para un valor (el frontend lo muestra junto al campo). */
export const mensajeDe = (esquema: v.GenericSchema, valor: unknown): string | null => {
	const r = v.safeParse(esquema, valor);
	return r.success ? null : (r.issues[0]?.message ?? 'valor inválido');
}

// Coincidencia cliente/servidor (FUND-03, CU-FUND-03-01): el formulario usa
// mensajeDe (mismo texto) y el servidor envuelve el ErrorCampo en 400 con la
// forma {code, field, message}. Campo desconocido en el body: 400 (lo aplica
// el handler único de FUND-04 llamando a chequearSinExtras antes de validar).

/** Convierte un ErrorCampo a la forma `{code, field, message}` del cable. */
export const aErrorValidacion = (e: ErrorCampo): ErrorValidacion => {
	return errorValidacion(e.campo, e.message);
}

/** Rechaza claves fuera de la lista: la primera extra es 400 con su nombre
 *  en `field` (el handler la envuelve con aErrorValidacion). */
export const chequearSinExtras = (permitidas: readonly string[], valor: unknown, objeto = 'cuerpo'): void => {
	if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) return;
	for (const k of Object.keys(valor)) {
		if (!permitidas.includes(k)) throw errorCampo(k, `campo desconocido en ${objeto}`);
	}
}

/** Texto q de la búsqueda del mapa/feed: hasta 80 (BUSQUEDA_LIMITS). */
export const TextoBusquedaSchema = v.pipe(
	v.string(),
	v.maxLength(BUSQUEDA_LIMITS.q.max, 'la búsqueda mide 80 como máximo')
);
