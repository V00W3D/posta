/**
 * @module posta
 * @description Dominio cartelera — tipos, límites y reglas en un solo lugar.
 *              Única fuente del frontend para longitudes, rangos, reglas de
 *              resolución y el mapeo form-state → payload de API (el form
 *              ya habla con nombres de la API).
 *
 * @example
 * ```ts
 * import { toPostInput, RULES } from '$lib/domain/post';
 * const input = toPostInput({ categoria, titulo, cuerpo, ... });
 * ```
 */

/** Límites del dominio: fuente única en posta-shared (re-export local). */
export { POST_LIMITS, MESSAGE_LIMITS } from 'posta-shared';

import { formatPrice } from '$lib/utils/format';
import { verbsOf, verbsOfProperties } from 'posta-shared';

/** Reglas de resolución: valor de API + label + hint juntos (no en 3 lugares). */
export const RULES = [
	{ value: 'consenso', label: 'Consenso', hint: 'se resuelve entre las partes' },
	{ value: 'claim', label: 'Reclamo', hint: 'el primer interesado se lo lleva' },
	{ value: 'expira', label: 'Expira', hint: 'se cierra automáticamente' },
	{ value: 'fija', label: 'Fija', hint: 'no expira, solo el autor la baja' }
] as const;

/** Regla de resolución vigente: uno de los valores de RULES. */
export type ResolutionRule = (typeof RULES)[number]['value'];

/** Regla por defecto al abrir el form. */
export const DEFAULT_RULE: ResolutionRule = 'expira';
/** Slug de la categoría de venta (única con foto obligatoria). */
export const SALE_SLUG = 'venta_oferta';

/** Monedas aceptadas para la venta (renglón `moneda` de la plantilla). */
export const CURRENCIES = ['ARS', 'USD', 'UYU', 'CLP', 'PEN', 'MXN', 'BRL', 'EUR'] as const;

/**
 * Extrae precio+moneda de los items del detalle: busca attribute con
 * `data.key === 'precio'` y `data.key === 'moneda'`. Tolerante: sin
 * moneda (ventas viejas) devuelve solo precio; sin precio devuelve null.
 */
/** Símbolo exportado `precioMoneda`. */
export const precioMoneda = (items: PostItem[]): { precio: string; moneda: string | null } | null => {
	const valor = (key: string): string | null => {
		for (const it of items) {
			if (it.kind !== 'attribute') continue;
			const d = it.data as Record<string, unknown>;
			if (d['key'] === key && typeof d['value'] === 'string' && d['value'].trim()) {
				return d['value'].trim();
			}
		}
		return null;
	};
	const precio = valor('precio');
	if (!precio) return null;
	return { precio, moneda: valor('moneda') };
}

/** Formatea "ARS 15.000": sin moneda (ventas viejas) devuelve solo el precio. */
export const formatearPrecio = (precio: string, moneda: string | null): string => {
	const n = Number(precio.replaceAll('.', '').replace(',', '.'));
	if (!moneda || !Number.isFinite(n)) return moneda ? `${moneda} ${precio}` : precio;
	return formatPrice(n, moneda);
}

/** true si la categoría es la de venta. */
export const esVenta = (categoria: string): boolean => {
	return categoria === SALE_SLUG;
}

/**
 * Valida el endurecido de venta (espejo del 400 del backend): foto
 * obligatoria y renglones precio+moneda con moneda del catálogo.
 * Mensaje o null.
 */
/** Símbolo exportado `validarVenta`. */
export const validarVenta = (s: PostFormState): string | null => {
	if (!esVenta(s.categoria)) return null;
	if (!(s.foto ?? '').trim()) return 'La venta pide foto: pegá la URL de la imagen';
	const precio = (s.extras['precio'] ?? '').trim();
	if (!precio) return 'La venta pide precio: escribí cuánto pedís';
	const n = Number(precio.replace(/\./g, '').replace(',', '.'));
	if (!Number.isFinite(n) || n <= 0) return 'El precio debe ser un número mayor a 0';
	const moneda = (s.extras['moneda'] ?? '').trim();
	if (!moneda) return 'La venta pide moneda: elegí una del listado';
	if (!(CURRENCIES as readonly string[]).includes(moneda))
		return `La moneda vale ${(CURRENCIES as readonly string[]).join(', ')}`;
	return null;
}

// Catálogo de categorías — fuente de verdad en el backend (GET /categorias).
// El frontend NO hardcodea la lista: se carga una vez y se guarda en
// stores/categories. `slug` es la clave estable de negocio que viaja
// en Posta.categoria / PostInput.categoria.
/** Categoría del catálogo: slug estable de negocio más etiqueta y acento. */
export type Category = {
	slug: string;
	label_es: string;
	accent_hex: string;
	/** Nombre del icono del backend (tag, search, …; ver iconFor). */
	icon: string;
};

/** Kinds de item estructurado que trae el detalle de una posta. */
export type PostItemKind = 'attribute' | 'url' | 'image' | 'date';

/** Un item estructurado del detalle (GET /postas/:id → `items`). */
export type PostItem = {
	kind: PostItemKind;
	label: string;
	data: Record<string, unknown>;
	position: number;
};

/** Estilo visual del papelito (columna `estilo` del backend, JSONB con defaults). */
export type PostBorder = 'recto' | 'spikes' | 'waves' | 'torn';
export type PostTexture = 'papel' | 'kraft' | 'cuadriculado';
export type PostFont = 'display' | 'texto' | 'mono';
/** Tintas del papelito: `auto` hereda el acento de la categoría. */
export type PostInk = 'auto' | 'marfil' | 'arena' | 'celeste' | 'menta' | 'rosa' | 'lila';

/** Estilo visual del papelito: borde, intensidad, textura, fuente y tinta. */
export type PostStyle = {
	borde: PostBorder;
	intensidad: 1 | 2 | 3;
	textura: PostTexture;
	fuente: PostFont;
	tinta: PostInk;
};

/** Defaults del estilo: los mismos que normaliza el backend. */
export const STYLE_DEFAULT: PostStyle = {
	borde: 'recto',
	intensidad: 1,
	textura: 'papel',
	fuente: 'texto',
	tinta: 'auto'
};

/** Opciones de borde del papelito para el selector de estilo. */
export const BORDES: { value: PostBorder; label: string }[] = [
	{ value: 'recto', label: 'Recto' },
	{ value: 'spikes', label: 'Picos' },
	{ value: 'waves', label: 'Ondas' },
	{ value: 'torn', label: 'Rasgado' }
];

/** Opciones de textura del papelito para el selector de estilo. */
export const TEXTURAS: { value: PostTexture; label: string }[] = [
	{ value: 'papel', label: 'Papel' },
	{ value: 'kraft', label: 'Kraft' },
	{ value: 'cuadriculado', label: 'Cuadriculado' }
];

/** Opciones de fuente del papelito para el selector de estilo. */
export const FUENTES_ESTILO: { value: PostFont; label: string }[] = [
	{ value: 'display', label: 'Titular' },
	{ value: 'texto', label: 'Texto' },
	{ value: 'mono', label: 'Mono' }
];

/** Opciones de tinta del papelito para el selector de estilo. */
export const TINTAS: { value: PostInk; label: string }[] = [
	{ value: 'auto', label: 'Auto' },
	{ value: 'marfil', label: 'Marfil' },
	{ value: 'arena', label: 'Arena' },
	{ value: 'celeste', label: 'Celeste' },
	{ value: 'menta', label: 'Menta' },
	{ value: 'rosa', label: 'Rosa' },
	{ value: 'lila', label: 'Lila' }
];

/**
 * Normaliza el estilo que llega de la API (tolerante: postas viejas traen
 * `{}` o claves rotas). Nunca tira: lo desconocido cae al default.
 */
export const normalizarEstilo = (raw: unknown): PostStyle => {
	const o = (raw ?? {}) as Record<string, unknown>;
	const borde: PostBorder = ['recto', 'spikes', 'waves', 'torn'].includes(o['borde'] as string)
		? (o['borde'] as PostBorder)
		: STYLE_DEFAULT.borde;
	const intensidad: 1 | 2 | 3 =
		o['intensidad'] === 2 || o['intensidad'] === 3 ? (o['intensidad'] as 1 | 2 | 3) : 1;
	const textura: PostTexture = ['papel', 'kraft', 'cuadriculado'].includes(o['textura'] as string)
		? (o['textura'] as PostTexture)
		: STYLE_DEFAULT.textura;
	const fuente: PostFont = ['display', 'texto', 'mono'].includes(o['fuente'] as string)
		? (o['fuente'] as PostFont)
		: STYLE_DEFAULT.fuente;
	const tinta: PostInk = [
		'auto',
		'marfil',
		'arena',
		'celeste',
		'menta',
		'rosa',
		'lila'
	].includes(o['tinta'] as string)
		? (o['tinta'] as PostInk)
		: STYLE_DEFAULT.tinta;
	return { borde, intensidad, textura, fuente, tinta };
}

/** Tipos de adhesión y tabla categoría→verbos: fuente única en posta-shared. */
export { VERB_LABELS, isCategoryVerb, verbsOf, VERBS_BY_PROPERTY, verbsOfProperties, verbsOfProperty } from 'posta-shared';

/** Verbos vigentes de un post: unión de sus propiedades; fallback legacy a su categoría. */
export const verbsForPost = (post: { categoria: string; propiedades?: string[] }): readonly string[] => {
	const props = post.propiedades ?? [];
	if (props.length > 0) return verbsOfProperties(props);
	return verbsOf(post.categoria);
}

/** Verbo de resolución por categoría (etiqueta del botón del autor). */
export const verboResolver = (categoria: string): string => {
	if (categoria === 'venta_oferta') return 'Vendido';
	if (categoria === 'objetos_perdidos') return 'Recuperado';
	if (categoria === 'alerta_reporte') return 'Ya pasó';
	return 'Resuelta';
}

/** true si vence dentro de 3 días (no resuelta, con expires_at). */
export const byExpiring = (p: { resolved: boolean; expires_at: string | null }): boolean => {
	if (p.resolved || !p.expires_at) return false;
	const ms = Date.parse(p.expires_at) - Date.now();
	return ms > 0 && ms <= 3 * 24 * 3600 * 1000;
}
/** Último mensaje del preview inline del chat (máx 2, ascendente). */
export type UltimoMensaje = {
	author_username: string;
	cuerpo: string;
	created_at: string;
};

/** Posta tal como la devuelve la API: identidad, contenido, geo y contadores sociales. */
export type Post = {
	id: string;
	author_id: string;
	author_username: string;
	/** Slug de categoría del catálogo de /categorias (fuente de verdad). */
	categoria: string;
	/** Propiedades PROP-01 (las manda el backend; vacío en vistas viejas). */
	propiedades?: string[];
	titulo: string;
	cuerpo: string;
	tag: string | null;
	/** URL de foto (http/https) o null si la posta no trae imagen. */
	foto: string | null;
	regla_resolucion: ResolutionRule;
	resolved: boolean;
	created_at: string;
	/** Última edición (igual a created_at si nunca se editó). */
	updated_at: string;
	/** true cuando updated_at > created_at (la UI muestra "editada"). */
	editada: boolean;
	/** Null cuando la regla es `fija` (no expira). */
	expires_at: string | null;
	/** Items estructurados del detalle; vacío si la posta es de texto libre. */
	items: PostItem[];
	/** Estilo visual del papelito (backend lo normaliza con defaults). */
	estilo: PostStyle;
	/** Contadores del feed social (GET /feed, GET /cuenta/guardados). */
	vistas?: number;
	n_mensajes?: number;
	n_guardados?: number;
	/** Grupo en cuyo nombre se publicó (null = a nombre propio). */
	grupo_id?: string | null;
	grupo_slug?: string | null;
	grupo_name?: string | null;
	/** true si la guardé yo (con sesión). */
	guardada?: boolean;
	/** Nivel PRIV-01 (publica por defecto; el candado se muestra si no es publica). */
	visibilidad?: string | null;
	/** Preview inline del chat (máx 2, asc). */
	ultimos_mensajes?: UltimoMensaje[];
	/** Acento de la categoría (color oficial del catálogo, ver tokens). */
	categoria_accent?: string | null;
	/** Icono de la categoría (nombre). */
	categoria_icon?: string | null;
	/** Precio declarado (string) o null. */
	precio?: string | null;
	/** true si el precio se puede charlar (solo venta). */
	flex_price?: boolean;
	/** false cuando el vendedor la marcó no disponible (solo venta). */
	disponible?: boolean;
	/** Lugar declarado (ej. "Perdido en") o null. */
	lugar?: string | null;
	/** Dónde vive el autor (texto) o null. */
	author_vive_en?: string | null;
	/** Conteos por tipo de adhesión. */
	adhesiones?: Record<string, number>;
	/** Tipos adheridos por mí (vacío sin sesión). */
	mis_adhesiones?: string[];
	/** Tipo de cuenta del autor (feed y perfil la traen). */
	tipo_cuenta?: 'persona' | 'empresa' | string | null;
};

/** Mensaje resumido del preview del feed (máx 2, asc). */

/** Un renglón de la plantilla de una categoría (GET /plantillas/:categoria). */
export type TemplateItem = {
	/** Kind: date, url, image o attribute. */
	kind: string;
	/** Clave de negocio del renglón (ej. `precio`). */
	key: string;
	/** Etiqueta en español para la UI. */
	label_es: string;
	/** Si el alta debe traer un item de este kind. */
	required: boolean;
	/** Pista corta para el vecino, o null. */
	hint: string | null;
};

/** Esquema de items de una categoría (`esquema` de GET /plantillas/:categoria). */
export type Template = {
	categoria: string;
	esquema: TemplateItem[];
};

/** Un item estructurado del alta: kind más payload libre. */
export type PostItemInput = {
	kind: string;
	label?: string;
	data: Record<string, unknown>;
};

/** Propiedades PROP-01 con su etiqueta visible. */
export const PROPIEDADES = [
	{ value: 'mercado', label: 'Mercado' },
	{ value: 'ayuda', label: 'Ayuda' },
	{ value: 'aviso', label: 'Aviso' },
	{ value: 'dialogo', label: 'Diálogo' }
] as const;

/** Slug legacy para la primera propiedad (compatibilidad de plantilla/vista). */
export const SLUG_BY_PROPERTY: Record<string, string> = {
	'mercado': 'venta_oferta',
	'ayuda': 'ayuda_mutua',
	'aviso': 'alerta_reporte',
	'dialogo': 'propuesta'
};

/** Propiedad para un slug legacy (edición de posts viejos). */
export const PROPERTY_BY_SLUG: Record<string, string> = {
	'venta_oferta': 'mercado',
	'servicio': 'mercado',
	'objetos_perdidos': 'ayuda',
	'ayuda_mutua': 'ayuda',
	'alerta_reporte': 'aviso',
	'propuesta': 'aviso',
	'lugares': 'aviso'
};

/** Payload de alta/edición de posta: sale de `toPostInput`, nunca se arma a mano. */
export type PostInput = {
	/** Slug de categoría del catálogo de /categorias. */
	categoria: string;
	/** Propiedades PROP-01 (1 a 3). */
	propiedades?: string[];
	titulo: string;
	cuerpo?: string;
	tag?: string;
	/** URL de foto (http/https); el backend valida con validator::url. */
	foto?: string;
	regla_resolucion?: ResolutionRule;
	items?: PostItemInput[];
	/** Nivel PRIV-03 (se omite si es `publica`, el default del backend). */
	visibilidad?: string;
	/** Precio charlable (solo venta, lo manda el autor). */
	flex_price?: boolean;
	/** Disponibilidad (solo venta, la cambia el autor). */
	disponible?: boolean;
	/** Estilo visual del papelito (borde/intensidad/textura/fuente). */
	estilo?: PostStyle;
};

/** Estado crudo del form, ya con nombres de la API. */
export type PostFormState = {
	categoria: string;
	/** Propiedades PROP-01 (1 a 3); la categoría legacy deriva de la primera. */
	propiedades: string[];
	titulo: string;
	cuerpo: string;
	etiqueta: string;
	foto?: string;
	regla: ResolutionRule;
	/** Nivel PRIV-03 elegido en el paso 4 (`publica` por defecto). */
	visibilidad?: string;
	/** Slug del grupo en cuyo nombre se publica (vacío = a nombre propio). */
	grupo_slug?: string;
	/** true = precio charlable (solo se manda en venta). */
	flexPrecio?: boolean;
	/** Valores de los campos extra de la plantilla, por `key` del renglón. */
	extras: Record<string, string>;
	/** Estilo visual elegido en la sección Estilo. */
	estilo: PostStyle;
};

/**
 * Mapea el estado del form al payload de API: trimmea y omite vacíos.
 * Puro y testeable.
 *
 * @param s - Estado crudo del form.
 * @param esquema - Renglones de la plantilla vigente (para armar `items`).
 */
/** Símbolo exportado `toPostInput`. */
export const toPostInput = (s: PostFormState, esquema: TemplateItem[] = []): PostInput => {
	const input: PostInput = {
		categoria: s.categoria,
		propiedades: s.propiedades,
		titulo: s.titulo.trim(),
		regla_resolucion: s.regla
	};
	const cuerpo = s.cuerpo.trim();
	if (cuerpo) input.cuerpo = cuerpo;
	const etiqueta = s.etiqueta.trim();
	if (etiqueta) input.tag = etiqueta;
	const foto = (s.foto ?? '').trim();
	if (foto) input.foto = foto;
	const groupSlug = (s.grupo_slug ?? '').trim();
	if (groupSlug) (input as unknown as Record<string, unknown>).grupo_slug = groupSlug;
	const visibilidad = (s.visibilidad ?? '').trim();
	if (visibilidad && visibilidad !== 'publica') input.visibilidad = visibilidad;
	const items = armarItems(s, esquema);
	if (items.length > 0) input.items = items;
	if (esVenta(s.categoria) && s.flexPrecio === true) input.flex_price = true;
	input.estilo = s.estilo ?? { ...STYLE_DEFAULT };
	return input;
}

/**
 * Arma los `items[]` del alta desde la plantilla y los extras del form:
 * attribute → `{key, value}`, url/image → `{key, url}`, date → `{key, start}`.
 * Omite renglones vacíos (el `required` se valida en el form y en el backend).
 */
/** Símbolo exportado `armarItems`. */
export const armarItems = (s: PostFormState, esquema: TemplateItem[]): PostItemInput[] => {
	const items: PostItemInput[] = [];
	for (const r of esquema) {
		const valor = (s.extras[r.key] ?? '').trim();
		if (!valor) continue;
		if (r.kind === 'attribute') {
			items.push({ kind: 'attribute', label: r.label_es, data: { key: r.key, value: valor } });
		} else if (r.kind === 'url' || r.kind === 'image') {
			items.push({ kind: r.kind, label: r.label_es, data: { key: r.key, url: valor } });
		} else if (r.kind === 'date') {
			items.push({ kind: 'date', label: r.label_es, data: { key: r.key, start: valor } });
		}
	}
	return items;
}

/**
 * Valida los renglones requeridos de la plantilla (mismo mensaje que el
 * backend: `falta item {kind} ({key})`). Devuelve el mensaje o null.
 */
export const validarPlantilla = (s: PostFormState, esquema: TemplateItem[]): string | null => {
	for (const r of esquema.filter((x) => x.required)) {
		if (!(s.extras[r.key] ?? '').trim()) return `falta item ${r.kind} (${r.key})`;
	}
	return null;
}

/** Mensaje del chat tal como lo devuelve GET /postas/:id/mensajes. */
export type PostMessage = {
	id: string;
	author_id: string;
	cuerpo: string;
	created_at: string;
	/** true si fue editado (lo muestra la burbuja como "editado"). */
	editado?: boolean;
	/** Solo cliente: mensaje optimista aún sin confirmar por el servidor. */
	pendiente?: boolean;
	/** Solo cliente: el envío falló y ofrece reintento. */
	fallo?: boolean;
};

/** Propuesta del lector: qué vio, resumen y acción sugerida (no ejecuta nada). */
export type Detection = {
	tipo: string;
	resumen: string;
	accion: string;
};

/** Respuesta de POST /postas/:id/mensajes: mensaje guardado + detecciones. */
export type CreateMessageOutput = {
	mensaje: PostMessage;
	detecciones: Detection[];
};

/** Límites del chat: fuente única en posta-shared (los usa validarPlantilla). */
