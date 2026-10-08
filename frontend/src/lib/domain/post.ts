/**
 * @module posta
 * @description Dominio red social — tipos, límites y reglas en un solo lugar.
 *              Única fuente del frontend para longitudes, rangos, reglas de
 *              resolución y el mapeo form-state → payload de API (el form
 *              ya habla con nombres de la API).
 *
 * @example
 * ```ts
 * import { toPostInput, RULES } from '$lib/domain/post';
 * const input = toPostInput({ categoria, doc, ... });
 * ```
 */

/** Límites del dominio: duplicados de $lib/contracts (fuente única: backend). */
export { MESSAGE_LIMITS } from '../contracts/limits.ts';

import type { DocBlock } from '$lib/contracts/doc';
import { imageUrls } from '$lib/contracts/doc';
import { priceIssue } from '$lib/contracts/schemas';
import { formatPrice } from '$lib/utils/format';
import { verbsOf } from '../contracts/verbs.ts';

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

import { CURRENCIES } from '$lib/contracts/currencies';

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
	if (imageUrls(s.doc).length === 0) return 'La venta pide al menos 1 foto';
	const precio = (s.extras['precio'] ?? '').trim();
	if (!precio) return 'La venta pide precio: escribí cuánto pedís';
	// Misma regla que el backend (priceIssue generado): formato y rango no
	// se redeclaran acá; solo vive el mensaje instantáneo.
	const falla = priceIssue(precio);
	if (falla === 'format') return 'El precio es un número con hasta 2 decimales';
	if (falla === 'range') return 'El precio debe ser un número mayor a 0';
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

/** Estilo visual del posta (columna `estilo` del backend, JSONB con defaults). */
export type PostBorder = 'recto' | 'spikes' | 'waves' | 'torn';
export type PostTexture = 'papel' | 'kraft' | 'cuadriculado';
export type PostFont = 'display' | 'texto' | 'mono';
/** Tintas del posta: `auto` hereda el acento de la categoría. */
export type PostInk = 'auto' | 'marfil' | 'arena' | 'celeste' | 'menta' | 'rosa' | 'lila';

/** Estilo visual del posta: borde, intensidad, textura, fuente y tinta. */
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

/** Tipos de adhesión y tabla categoría→verbos: duplicados de $lib/contracts. */
export { VERB_LABELS, isCategoryVerb } from '../contracts/verbs.ts';

/** Verbos vigentes de un post: los de su categoría. */
export const verbsForPost = (post: { categoria: string }): readonly string[] => {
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
	/** Documento por bloques (pieza 1 del creador). */
	doc: DocBlock[];
	tag: string | null;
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
	/** Estilo visual del posta (backend lo normaliza con defaults). */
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
	/** Excluidos de la personalizada (solo el autor los ve). */
	ocultos?: string[];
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
	/** Conteos por emoji de reacción (públicos). */
	reacciones?: Record<string, number>;
	/** Emojis reaccionados por mí (vacío sin sesión). */
	my_reactions?: string[];
	/** Tipo de cuenta del autor (feed y perfil la traen). */
	tipo_cuenta?: 'persona' | 'empresa' | string | null;
	/** Veredicto de Laya (juicio tipado; ausente = silencio, no se muestra). */
	verdict_kind?: string | null;
	verdict_winner?: string | null;
	verdict_percent?: number | null;
	verdict_votes?: number | null;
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
	/** Pista corta del renglón, o null. */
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

/** Id único de bloque (sin crypto en SSR). */
/** Símbolo exportado `blockId`. */
export const blockId = (): string => {
	return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `b${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
}

/**
 * Parte una línea con marcas de negrita y cursiva en tramos.
 * Puro: sin marcas devuelve un solo tramo de texto.
 */
export const parseSpans = (line: string): { text: string; bold?: boolean; italic?: boolean; font?: string }[] => {
	const out: { text: string; bold?: boolean; italic?: boolean; font?: string }[] = [];
	const rx = /\*([^*\n]+)\*|_([^_\n]+)_/g;
	let last = 0;
	let m: RegExpExecArray | null;
	while ((m = rx.exec(line)) !== null) {
		if (m.index > last) out.push({ text: line.slice(last, m.index) });
		if (m[1] !== undefined) out.push({ text: m[1], bold: true });
		else out.push({ text: m[2]!, italic: true });
		last = m.index + m[0].length;
	}
	if (last < line.length) out.push({ text: line.slice(last) });
	return out.filter((s) => s.text.length > 0);
}

/** Etiqueta interna de fuente: <f:id>texto</f> (el id se valida al renderizar). */
const FONT_RE = /<f:([a-z]+)>(.+?)<\/f>/g;

/**
 * Parte una línea con marcas de negrita, cursiva y fuente en tramos.
 * Puro: sin marcas devuelve un solo tramo de texto.
 */
export const parseSpansFull = (line: string): { text: string; bold?: boolean; italic?: boolean; font?: string }[] => {
	const out: { text: string; bold?: boolean; italic?: boolean; font?: string }[] = [];
	let last = 0;
	let m: RegExpExecArray | null;
	FONT_RE.lastIndex = 0;
	while ((m = FONT_RE.exec(line)) !== null) {
		if (m.index > last) out.push(...parseSpans(line.slice(last, m.index)));
		for (const s of parseSpans(m[2]!)) out.push({ ...s, font: m[1] });
		last = m.index + m[0].length;
	}
	if (last < line.length) out.push(...parseSpans(line.slice(last)));
	return out.filter((s) => s.text.length > 0);
}

/**
 * Convierte el texto del composer en bloques del documento.
 * @param text Texto crudo. @param photos URLs ya subidas.
 */
export const parseRichText = (text: string, photos: string[] = []): DocBlock[] => {
	const blocks: DocBlock[] = [];
	const listItems: string[] = [];
	let pendingList: 'ul' | 'ol' | null = null;
	const flushList = (): void => {
		if (listItems.length > 0 && pendingList)
			blocks.push({ id: blockId(), type: 'list', data: { ordered: pendingList === 'ol', items: [...listItems] } });
		listItems.length = 0;
		pendingList = null;
	};
	const ORDERED_RE = /^\d+\. /;
	const tableRows: string[][] = [];
	const flushTable = (): void => {
		if (tableRows.length > 0) blocks.push({ id: blockId(), type: 'table', data: { rows: tableRows.map((r) => [...r]) } });
		tableRows.length = 0;
	};
	for (const raw of text.split('\n')) {
		const line = raw.trim();
		if (line.startsWith('# ')) {
			flushList();
			flushTable();
			blocks.push({ id: blockId(), type: 'heading', data: { text: line.slice(2).trim() } });
		} else if (line.startsWith('## ')) {
			flushList();
			flushTable();
			blocks.push({ id: blockId(), type: 'subheading', data: { text: line.slice(3).trim() } });
		} else if (line.startsWith('> ')) {
			flushList();
			flushTable();
			blocks.push({ id: blockId(), type: 'quote', data: { text: line.slice(2).trim() } });
		} else if (line.startsWith('- ') || line.startsWith('• ')) {
			if (pendingList === 'ol') flushList();
			flushTable();
			listItems.push(line.slice(2).trim());
			pendingList = 'ul';
		} else if (ORDERED_RE.test(line)) {
			if (pendingList === 'ul') flushList();
			flushTable();
			listItems.push(line.replace(ORDERED_RE, '').trim());
			pendingList = 'ol';
		} else if (line.length === 0) {
			flushList();
			flushTable();
		} else if (line.startsWith('|') && line.endsWith('|') && line.length > 2) {
			flushList();
			tableRows.push(line.slice(1, -1).split('|').map((c) => c.trim()));
		} else {
			if (pendingList) flushList();
			flushTable();
			blocks.push({ id: blockId(), type: 'text', data: { spans: parseSpansFull(raw.trim()) } });
		}
	}
	flushList();
	flushTable();
	for (const url of photos) blocks.push({ id: blockId(), type: 'image', data: { url } });
	return blocks;
}

/**
 * Aplana el doc editable a texto con marcas (ida y vuelta con parseRichText).
 * Foto: se excluye (vive en `photos`). Puro.
 */
export const docToRichText = (doc: DocBlock[]): string => {
	const lines: string[] = [];
	const flat = (spans: { text: string; bold?: boolean; italic?: boolean; font?: string }[]): string => {
		return spans
			.map((s) => {
				const t = s.bold ? `*${s.text}*` : s.italic ? `_${s.text}_` : s.text;
				return s.font ? `<f:${s.font}>${t}</f>` : t;
			})
			.join('');
	};
	for (const b of doc) {
		if (b.type === 'heading') lines.push(`# ${b.data.text}`);
		else if (b.type === 'subheading') lines.push(`## ${b.data.text}`);
		else if (b.type === 'text') lines.push(flat(b.data.spans));
		else if (b.type === 'list')
			if (b.data.ordered) b.data.items.forEach((it, i) => lines.push(`${i + 1}. ${it}`));
			else for (const it of b.data.items) lines.push(`- ${it}`);
		else if (b.type === 'quote') lines.push(`> ${b.data.text}`);
		else if (b.type === 'table') for (const r of b.data.rows) lines.push(`| ${r.join(' | ')} |`);
	}
	return lines.join('\n');
}

/** Payload de alta/edición de posta: sale de `toPostInput`, nunca se arma a mano. */
export type PostInput = {
	/** Slug de categoría del catálogo de /categorias. */
	categoria: string;
	/** Excluidos de la visibilidad personalizada (usernames; máx 50). */
	ocultos?: string[];
	/** Documento por bloques (el backend exige ≥1 bloque con contenido). */
	doc: DocBlock[];
	tag?: string;
	regla_resolucion?: ResolutionRule;
	items?: PostItemInput[];
	/** Nivel PRIV-03 (se omite si es `publica`, el default del backend). */
	visibilidad?: string;
	/** Precio charlable (solo venta, lo manda el autor). */
	flex_price?: boolean;
	/** Disponibilidad (solo venta, la cambia el autor). */
	disponible?: boolean;
	/** Estilo visual del posta (borde/intensidad/textura/fuente). */
	estilo?: PostStyle;
};

/** Estado crudo del form, ya con nombres de la API. */
export type PostFormState = {
	categoria: string;
	/** Documento por bloques (pieza 1 del creador). */
	doc: DocBlock[];
	etiqueta: string;
	regla: ResolutionRule;
	/** Nivel de visibilidad elegido arriba (`publica` por defecto). */
	visibilidad?: string;
	/** Slug del grupo destinatario (visibilidad grupal; vacío = sin grupo). */
	grupo_slug?: string;
	/** Excluidos de la visibilidad personalizada (usernames). */
	ocultos?: string[];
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
		doc: s.doc,
		regla_resolucion: s.regla
	};
	if ((s.ocultos ?? []).length > 0) input.ocultos = [...s.ocultos!];
	const etiqueta = s.etiqueta.trim();
	if (etiqueta) input.tag = etiqueta;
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
	author_username?: string;
	cuerpo: string;
	/** Padre del hilo (POST-14); ausente o null = raíz. */
	parent_id?: string | null;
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

/** Límites del chat: duplicados de $lib/contracts (los usa validarPlantilla). */
