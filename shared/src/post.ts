// TYPE: Contract
// ROLE: Tipos puros de posta sin dependencias (aptos para el frontend).
// RESPONSIBILITY: Declarar tipos e interfaces del dominio cartelera.
// DEFINED: Post, PostInput, PostItem, ResolutionRule, RULES, Category, Template, Zone, PostMessage.

// Parte pura de lo hoy duplicado entre frontend/src/lib/domain/post.ts y los
// contratos del backend. Sin valibot a propósito: el frontend valida a
// mano y no debe heredar la dependencia; los esquemas viven en esquemas.ts.

/** Reglas de resolución: valor de API + label + hint juntos (no en 3 lugares). */
export const RULES = [
	{ value: 'consenso', label: 'Consenso', hint: 'se resuelve entre las partes' },
	{ value: 'claim', label: 'Reclamo', hint: 'el primer interesado se lo lleva' },
	{ value: 'expira', label: 'Expira', hint: 'se cierra automáticamente' },
	{ value: 'fija', label: 'Fija', hint: 'no expira, solo el autor la baja' }
] as const;

/** Cómo se resuelve la posta (valor de API de RULES). */
export type ResolutionRule = (typeof RULES)[number]['value'];

/** Regla por defecto al abrir el form. */
export const DEFAULT_RULE: ResolutionRule = 'expira';
/** Slug de la categoría de venta (única con foto+zona obligatorias). */
export const SALE_SLUG = 'venta_oferta';

/** Monedas aceptadas para la venta (renglón `moneda` de la plantilla). */
export const CURRENCIES = ['ARS', 'USD', 'UYU', 'CLP', 'PEN', 'MXN', 'BRL', 'EUR'] as const;

export type Currency = (typeof CURRENCIES)[number];

/** Categoría del catálogo de GET /categorias. */
export type Category = {
	slug: string;
	label_es: string;
	accent_hex: string;
};

/** Clase de item estructurado del detalle de la posta. */
export type PostItemKind = 'attribute' | 'url' | 'image' | 'date' | 'location';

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
/** Tinta del papelito (auto usa la de la categoría). */
export type PostInk = 'auto' | 'marfil' | 'arena' | 'celeste' | 'menta' | 'rosa' | 'lila';

/** Estilo visual del papelito (columna estilo del backend). */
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

/** Posta de la cartelera tal como la devuelve la API. */
export type Post = {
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
	regla_resolucion: ResolutionRule;
	resolved: boolean;
	created_at: string;
	/** Null cuando la regla es `fija` (no expira). */
	expires_at: string | null;
	/** Items estructurados del detalle; vacío si la posta es de texto libre. */
	items: PostItem[];
	/** Estilo visual del papelito (backend lo normaliza con defaults). */
	estilo: PostStyle;
};

/** Un renglón de la plantilla de una categoría (GET /plantillas/:categoria). */
export type TemplateItem = {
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

/** Zone del catálogo de GET /zonas: `code` es la clave corta de negocio. */
export type Zone = {
	code: string;
	name: string;
	/** País ISO-2 de la zona (ej. `AR`). */
	country: string;
};

/** Datos para crear o editar una posta (el backend valida con esquemas). */
export type PostInput = {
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
	regla_resolucion?: ResolutionRule;
	items?: PostItemInput[];
	/** Estilo visual del papelito (borde/intensidad/textura/fuente). */
	estilo?: PostStyle;
};

/** Resultado de verificación de zona para un punto geográfico. */
export type VerifyZoneResult = {
	/** `true` si el punto cae dentro de una zona publicada. */
	dentro: boolean;
	/** Nombre de la zona que contiene el punto, o `null` si está fuera. */
	zona: string | null;
	/** Code corto de la zona, o `null` si está fuera. */
	code?: string | null;
	/** País ISO-2 de la zona, o `null` si está fuera. */
	country?: string | null;
};

/** Mensaje del chat tal como lo devuelve GET /postas/:id/mensajes. */
export type PostMessage = {
	id: string;
	author_id: string;
	cuerpo: string;
	created_at: string;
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
