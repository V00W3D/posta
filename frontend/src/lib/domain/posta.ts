/**
 * @module posta
 * @description Dominio cartelera — tipos, límites y reglas en un solo lugar.
 *              Única fuente del frontend para longitudes, rangos, reglas de
 *              resolución y el mapeo form-state → payload de API (el form
 *              ya habla con nombres de la API).
 *
 * @example
 * ```ts
 * import { toPostaInput, REGLAS } from '$lib/domain/posta';
 * const input = toPostaInput({ categoria, titulo, cuerpo, ... });
 * ```
 */

/** Límites del dominio: fuente única en posta-shared (re-export local). */
export { POSTA_LIMITS, MENSAJE_LIMITS, CUENTA_LIMITS, ATRIBUTO_LIMITS, PAGINACION_LIMITS } from 'posta-shared';

/** Reglas de resolución: valor de API + label + hint juntos (no en 3 lugares). */
export const REGLAS = [
	{ value: 'consenso', label: 'Consenso', hint: 'se resuelve entre las partes' },
	{ value: 'claim', label: 'Reclamo', hint: 'el primer interesado se lo lleva' },
	{ value: 'expira', label: 'Expira', hint: 'se cierra automáticamente' },
	{ value: 'fija', label: 'Fija', hint: 'no expira, solo el autor la baja' }
] as const;

export type ReglaResolucion = (typeof REGLAS)[number]['value'];

/** Regla por defecto al abrir el form. */
export const REGLA_DEFAULT: ReglaResolucion = 'expira';
/** Slug de la categoría de venta (única con foto+zona obligatorias). */
export const VENTA_SLUG = 'venta_oferta';

/** Monedas aceptadas para la venta (renglón `moneda` de la plantilla). */
export const MONEDAS = ['ARS', 'USD', 'UYU', 'CLP', 'PEN', 'MXN', 'BRL', 'EUR'] as const;

export type Moneda = (typeof MONEDAS)[number];

/**
 * Extrae precio+moneda de los items del detalle: busca attribute con
 * `data.key === 'precio'` y `data.key === 'moneda'`. Tolerante: sin
 * moneda (ventas viejas) devuelve solo precio; sin precio devuelve null.
 */
export function precioMoneda(items: PostaItem[]): { precio: string; moneda: string | null } | null {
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
export function formatearPrecio(precio: string, moneda: string | null): string {
	return moneda ? `${moneda} ${precio}` : precio;
}

/** true si la categoría es la de venta. */
export function esVenta(categoria: string): boolean {
	return categoria === VENTA_SLUG;
}

/**
 * Valida el endurecido de venta (espejo del 400 del backend): foto
 * obligatoria, zona escrita o punto con coords, y renglones precio+moneda
 * con moneda del catálogo. Mensaje o null.
 */
export function validarVenta(s: PostaFormState): string | null {
	if (!esVenta(s.categoria)) return null;
	if (!(s.foto ?? '').trim()) return 'La venta pide foto: pegá la URL de la imagen';
	const zona = s.zona.trim();
	const conPunto = s.lat !== null && s.lng !== null;
	if (!zona && !conPunto) return 'La venta pide zona escrita o punto en el mapa';
	const precio = (s.extras['precio'] ?? '').trim();
	if (!precio) return 'La venta pide precio: escribí cuánto pedís';
	const n = Number(precio.replace(/\./g, '').replace(',', '.'));
	if (!Number.isFinite(n) || n <= 0) return 'El precio tiene que ser un número mayor a 0';
	const moneda = (s.extras['moneda'] ?? '').trim();
	if (!moneda) return 'La venta pide moneda: elegí una del listado';
	if (!(MONEDAS as readonly string[]).includes(moneda))
		return `La moneda vale ${(MONEDAS as readonly string[]).join(', ')}`;
	return null;
}

// Catálogo de categorías — fuente de verdad en el backend (GET /categorias).
// El frontend NO hardcodea la lista: se carga una vez y se guarda en
// stores/categorias. `slug` es la clave estable de negocio que viaja
// en Posta.categoria / PostaInput.categoria.
export interface Categoria {
	slug: string;
	label_es: string;
	accent_hex: string;
}

export type PostaItemKind = 'attribute' | 'url' | 'image' | 'date' | 'location';

/** Un item estructurado del detalle (GET /postas/:id → `items`). */
export interface PostaItem {
	kind: PostaItemKind;
	label: string;
	data: Record<string, unknown>;
	position: number;
}

/** Estilo visual del papelito (columna `estilo` del backend, JSONB con defaults). */
export type PostaBorde = 'recto' | 'spikes' | 'waves' | 'torn';
export type PostaTextura = 'papel' | 'kraft' | 'cuadriculado';
export type PostaFuente = 'display' | 'texto' | 'mono';
export type PostaTinta = 'auto' | 'marfil' | 'arena' | 'celeste' | 'menta' | 'rosa' | 'lila';

export interface PostaEstilo {
	borde: PostaBorde;
	intensidad: 1 | 2 | 3;
	textura: PostaTextura;
	fuente: PostaFuente;
	tinta: PostaTinta;
}

/** Defaults del estilo: los mismos que normaliza el backend. */
export const ESTILO_DEFAULT: PostaEstilo = {
	borde: 'recto',
	intensidad: 1,
	textura: 'papel',
	fuente: 'texto',
	tinta: 'auto'
};

export const BORDES: { value: PostaBorde; label: string }[] = [
	{ value: 'recto', label: 'Recto' },
	{ value: 'spikes', label: 'Picos' },
	{ value: 'waves', label: 'Ondas' },
	{ value: 'torn', label: 'Rasgado' }
];

export const TEXTURAS: { value: PostaTextura; label: string }[] = [
	{ value: 'papel', label: 'Papel' },
	{ value: 'kraft', label: 'Kraft' },
	{ value: 'cuadriculado', label: 'Cuadriculado' }
];

export const FUENTES_ESTILO: { value: PostaFuente; label: string }[] = [
	{ value: 'display', label: 'Titular' },
	{ value: 'texto', label: 'Texto' },
	{ value: 'mono', label: 'Mono' }
];

export const TINTAS: { value: PostaTinta; label: string }[] = [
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
export function normalizarEstilo(raw: unknown): PostaEstilo {
	const o = (raw ?? {}) as Record<string, unknown>;
	const borde: PostaBorde = ['recto', 'spikes', 'waves', 'torn'].includes(o['borde'] as string)
		? (o['borde'] as PostaBorde)
		: ESTILO_DEFAULT.borde;
	const intensidad: 1 | 2 | 3 =
		o['intensidad'] === 2 || o['intensidad'] === 3 ? (o['intensidad'] as 1 | 2 | 3) : 1;
	const textura: PostaTextura = ['papel', 'kraft', 'cuadriculado'].includes(o['textura'] as string)
		? (o['textura'] as PostaTextura)
		: ESTILO_DEFAULT.textura;
	const fuente: PostaFuente = ['display', 'texto', 'mono'].includes(o['fuente'] as string)
		? (o['fuente'] as PostaFuente)
		: ESTILO_DEFAULT.fuente;
	const tinta: PostaTinta = [
		'auto',
		'marfil',
		'arena',
		'celeste',
		'menta',
		'rosa',
		'lila'
	].includes(o['tinta'] as string)
		? (o['tinta'] as PostaTinta)
		: ESTILO_DEFAULT.tinta;
	return { borde, intensidad, textura, fuente, tinta };
}

/** Tipos de adhesión y tabla categoría→verbos: fuente única en posta-shared. */
export {
	TIPOS_ADHESION,
	VERBOS_POR_CATEGORIA,
	ETIQUETAS_VERBO,
	esTipoAdhesion,
	esVerboDeCategoria,
	verbosDe,
	esMontoAdhesion,
	type TipoAdhesion
} from 'posta-shared';

/** Verbo de resolución por categoría (etiqueta del botón del autor). */
export function verboResolver(categoria: string): string {
	if (categoria === 'objetos_perdidos') return 'Recuperado';
	if (categoria === 'alerta_reporte') return 'Ya pasó';
	return 'Resuelta';
}

/** true si vence dentro de 3 días (no resuelta, con expires_at). */
export function porVencer(p: { resolved: boolean; expires_at: string | null }): boolean {
	if (p.resolved || !p.expires_at) return false;
	const ms = Date.parse(p.expires_at) - Date.now();
	return ms > 0 && ms <= 3 * 24 * 3600 * 1000;
}
export interface UltimoMensaje {
	author_username: string;
	cuerpo: string;
	created_at: string;
}

export interface Posta {
	id: string;
	author_id: string;
	author_username: string;
	/** Slug de categoría del catálogo de /categorias (fuente de verdad). */
	categoria: string;
	titulo: string;
	cuerpo: string;
	tag: string | null;
	/** URL de foto (http/https) o null si la posta no trae imagen. */
	foto: string | null;
	lat: number | null;
	lng: number | null;
	zone: string | null;
	regla_resolucion: ReglaResolucion;
	resolved: boolean;
	created_at: string;
	/** Última edición (igual a created_at si nunca se editó). */
	updated_at: string;
	/** true cuando updated_at > created_at (la UI muestra "editada"). */
	editada: boolean;
	/** Null cuando la regla es `fija` (no expira). */
	expires_at: string | null;
	/** Items estructurados del detalle; vacío si la posta es de texto libre. */
	items: PostaItem[];
	/** Estilo visual del papelito (backend lo normaliza con defaults). */
	estilo: PostaEstilo;
	/** Contadores del feed social (GET /feed, GET /cuenta/guardados). */
	vistas?: number;
	n_mensajes?: number;
	n_guardados?: number;
	/** Grupo en cuyo nombre se publicó (null = a nombre propio). */
	grupo_id?: string | null;
	grupo_slug?: string | null;
	grupo_nombre?: string | null;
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
	/** Dónde vive el autor (texto) o null. Nunca mostrar `zone`. */
	author_vive_en?: string | null;
	/** Conteos por tipo de adhesión. */
	adhesiones?: Record<string, number>;
	/** Tipos adheridos por mí (vacío sin sesión). */
	mis_adhesiones?: string[];
	/** Tipo de cuenta del autor (feed y perfil la traen). */
	tipo_cuenta?: 'persona' | 'empresa' | string | null;
}

/** Mensaje resumido del preview del feed (máx 2, asc). */

/** Un renglón de la plantilla de una categoría (GET /plantillas/:categoria). */
export interface PlantillaItem {
	/** Kind: location, date, url, image o attribute. */
	kind: string;
	/** Clave de negocio del renglón (ej. `precio`). */
	key: string;
	/** Etiqueta en español para la UI. */
	label_es: string;
	/** Si el alta debe traer un item de este kind. */
	required: boolean;
	/** Pista corta para el vecino, o null. */
	hint: string | null;
}

/** Esquema de items de una categoría (`esquema` de GET /plantillas/:categoria). */
export interface Plantilla {
	categoria: string;
	esquema: PlantillaItem[];
}

/** Un item estructurado del alta: kind más payload libre. */
export interface PostaItemInput {
	kind: string;
	label?: string;
	data: Record<string, unknown>;
}

/** Zona del catálogo de GET /zonas: `code` es la clave corta de negocio. */
export interface Zona {
	code: string;
	name: string;
	/** País ISO-2 de la zona (ej. `AR`). */
	country: string;
}

export interface PostaInput {
	/** Slug de categoría del catálogo de /categorias. */
	categoria: string;
	titulo: string;
	cuerpo?: string;
	tag?: string;
	/** URL de foto (http/https); el backend valida con validator::url. */
	foto?: string;
	zone?: string;
	lat?: number;
	lng?: number;
	regla_resolucion?: ReglaResolucion;
	items?: PostaItemInput[];
	/** Nivel PRIV-03 (se omite si es `publica`, el default del backend). */
	visibilidad?: string;
	/** Precio charlable (solo venta, lo manda el autor). */
	flex_price?: boolean;
	/** Disponibilidad (solo venta, la cambia el autor). */
	disponible?: boolean;
	/** Estilo visual del papelito (borde/intensidad/textura/fuente). */
	estilo?: PostaEstilo;
}

/** Estado crudo del form, ya con nombres de la API. */
export interface PostaFormState {
	categoria: string;
	titulo: string;
	cuerpo: string;
	etiqueta: string;
	foto?: string;
	zona: string;
	lat: number | null;
	lng: number | null;
	regla: ReglaResolucion;
	/** Nivel PRIV-03 elegido en el paso 4 (`publica` por defecto). */
	visibilidad?: string;
	/** Slug del grupo en cuyo nombre se publica (vacío = a nombre propio). */
	grupo_slug?: string;
	/** true = precio charlable (solo se manda en venta). */
	flexPrecio?: boolean;
	/** Valores de los campos extra de la plantilla, por `key` del renglón. */
	extras: Record<string, string>;
	/** Estilo visual elegido en la sección Estilo. */
	estilo: PostaEstilo;
}

/**
 * Mapea el estado del form al payload de API: trimmea y omite vacíos,
 * solo manda lat/lng si van juntos. Puro y testeable.
 *
 * @param s - Estado crudo del form.
 * @param esquema - Renglones de la plantilla vigente (para armar `items`).
 */
export function toPostaInput(s: PostaFormState, esquema: PlantillaItem[] = []): PostaInput {
	const input: PostaInput = {
		categoria: s.categoria,
		titulo: s.titulo.trim(),
		regla_resolucion: s.regla
	};
	const cuerpo = s.cuerpo.trim();
	if (cuerpo) input.cuerpo = cuerpo;
	const etiqueta = s.etiqueta.trim();
	if (etiqueta) input.tag = etiqueta;
	const foto = (s.foto ?? '').trim();
	if (foto) input.foto = foto;
	const zona = s.zona.trim();
	if (zona) input.zone = zona;
	if (s.lat !== null && s.lng !== null) {
		input.lat = s.lat;
		input.lng = s.lng;
	}
	const grupoSlug = (s.grupo_slug ?? '').trim();
	if (grupoSlug) (input as unknown as Record<string, unknown>).grupo_slug = grupoSlug;
	const visibilidad = (s.visibilidad ?? '').trim();
	if (visibilidad && visibilidad !== 'publica') input.visibilidad = visibilidad;
	const items = armarItems(s, esquema);
	if (items.length > 0) input.items = items;
	if (esVenta(s.categoria) && s.flexPrecio === true) input.flex_price = true;
	input.estilo = s.estilo ?? { ...ESTILO_DEFAULT };
	return input;
}

/**
 * Arma los `items[]` del alta desde la plantilla y los extras del form:
 * attribute → `{key, value}`, url/image → `{key, url}`, date → `{key, start}`,
 * location → `{key, lat, lng}` del punto elegido en el mapa. Omite renglones
 * vacíos (el `required` se valida en el form y en el backend).
 */
export function armarItems(s: PostaFormState, esquema: PlantillaItem[]): PostaItemInput[] {
	const items: PostaItemInput[] = [];
	for (const r of esquema) {
		if (r.kind === 'location') {
			if (s.lat !== null && s.lng !== null) {
				items.push({
					kind: 'location',
					label: r.label_es,
					data: { key: r.key, lat: s.lat, lng: s.lng }
				});
			}
			continue;
		}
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
export function validarPlantilla(s: PostaFormState, esquema: PlantillaItem[]): string | null {
	for (const r of esquema.filter((x) => x.required)) {
		if (r.kind === 'location') {
			if (s.lat === null || s.lng === null) return `falta item ${r.kind} (${r.key})`;
			continue;
		}
		if (!(s.extras[r.key] ?? '').trim()) return `falta item ${r.kind} (${r.key})`;
	}
	return null;
}

/** Resultado de verificación de zona para un punto geográfico. */
export interface VerificarZonaResult {
	/** `true` si el punto cae dentro de una zona publicada. */
	dentro: boolean;
	/** Nombre de la zona que contiene el punto, o `null` si está fuera. */
	zona: string | null;
	/** Code corto de la zona, o `null` si está fuera. */
	code?: string | null;
	/** País ISO-2 de la zona, o `null` si está fuera. */
	country?: string | null;
}

/** Mensaje del chat tal como lo devuelve GET /postas/:id/mensajes. */
export interface PostaMensaje {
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
}

/** Propuesta del lector: qué vio, resumen y acción sugerida (no ejecuta nada). */
export interface Deteccion {
	tipo: string;
	resumen: string;
	accion: string;
}

/** Respuesta de POST /postas/:id/mensajes: mensaje guardado + detecciones. */
export interface CrearMensajeOutput {
	mensaje: PostaMensaje;
	detecciones: Deteccion[];
}

/** Límites del chat: fuente única en posta-shared (los usa validarPlantilla). */
