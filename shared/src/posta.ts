// TYPE: Contract
// ROLE: Tipos puros de posta sin dependencias (aptos para el frontend).
// RESPONSIBILITY: Declarar tipos e interfaces del dominio cartelera.
// DEFINED: Posta, PostaInput, PostaItem, ReglaResolucion, REGLAS, Categoria, Plantilla, Zona, PostaMensaje.

// Parte pura de lo hoy duplicado entre frontend/src/lib/domain/posta.ts y los
// contratos del backend-ts. Sin valibot a propósito: el frontend valida a
// mano y no debe heredar la dependencia; los esquemas viven en esquemas.ts.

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
	/** Posición X del papelito en el tablero (px, null = abanico inicial). */
	pos_x: number | null;
	/** Posición Y del papelito en el tablero (px, null = abanico inicial). */
	pos_y: number | null;
	created_at: string;
	/** Null cuando la regla es `fija` (no expira). */
	expires_at: string | null;
	/** Items estructurados del detalle; vacío si la posta es de texto libre. */
	items: PostaItem[];
	/** Estilo visual del papelito (backend lo normaliza con defaults). */
	estilo: PostaEstilo;
}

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
	/** Estilo visual del papelito (borde/intensidad/textura/fuente). */
	estilo?: PostaEstilo;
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
