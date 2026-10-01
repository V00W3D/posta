// TYPE: Contract
// ROLE: Límites numéricos del dominio compartidos por backend y frontend.
// RESPONSIBILITY: Declarar los límites de postas, mensajes, cuenta, atributos, grupos, categorías, reportes, búsqueda y paginación como fuente única.
// DEFINED: POSTA_LIMITS, MENSAJE_LIMITS, CUENTA_LIMITS, ATRIBUTO_LIMITS, GRUPO_LIMITS, CATEGORIA_LIMITS, REPORTE_LIMITS, BUSQUEDA_LIMITS, PAGINACION_LIMITS.

// Fuente única: antes vivían duplicados en frontend/src/lib/domain/posta.ts
// (POSTA_LIMITS, MENSAJE_LIMITS), hardcodeados en los esquemas valibot del
// backend (3/30/160/500/20), en backend/src/modules/world/{atributos,service}.ts,
// en grupos/service.ts (80/160), categorias.ts (2/40/60), reportes.ts (200),
// store.ts y editar.ts (120), mensajes.ts (200) y buscar-mapa.ts (30/80).
// Los valores son los ya vigentes en ambos lados; cambiarlos es cambio de
// contrato y va por unidad propia.

/** Límites del dominio (backend: CHECK + valibot; frontend: atributos HTML). */
export const POSTA_LIMITS = {
	titulo: { min: 3, max: 120 },
	cuerpo: { max: 2000 },
	lat: { min: -90, max: 90 },
	lng: { min: -180, max: 180 }
} as const;

/** Límites del chat (backend: valibot; encuentro 1–200 cada campo). */
export const MENSAJE_LIMITS = {
	cuerpo: { min: 1, max: 1000 },
	encuentro: { min: 1, max: 200 }
} as const;

/** Límites de la cuenta (register, login, foto y bio del perfil). */
export const CUENTA_LIMITS = {
	username: { min: 3, max: 30 },
	email: { max: 320 },
	clave: { min: 8 },
	telefono: { min: 7, max: 20 },
	bio: { max: 160 },
	foto: { max: 500 },
	nombre: { min: 1, max: 100 },
	apellidos: { min: 1, max: 10 },
	segundosNombres: { max: 10 }
} as const;

/** Límites de los atributos libres del perfil (PUT /cuenta/atributos). */
export const ATRIBUTO_LIMITS = {
	set: { max: 20 },
	clave: { min: 1, max: 30 },
	valor: { min: 1, max: 30 }
} as const;

/** Límites de los grupos (crear/editar: slug 3–30, nombre 1–80; bio y foto reusan CUENTA_LIMITS). */
export const GRUPO_LIMITS = {
	slug: { min: 3, max: 30 },
	nombre: { min: 1, max: 80 }
} as const;

/** Límites de las categorías del admin (slug 2–40, etiqueta 2–60). */
export const CATEGORIA_LIMITS = {
	slug: { min: 2, max: 40 },
	label: { min: 2, max: 60 }
} as const;

/** Límites de los reportes (motivo 1–200, detalle opcional de hasta 200). */
export const REPORTE_LIMITS = {
	motivo: { min: 1, max: 200 },
	detalle: { max: 200 }
} as const;

/** Límites de la búsqueda (texto q de hasta 80, q del admin de hasta 100, slugs de hasta 30). */
export const BUSQUEDA_LIMITS = {
	q: { max: 80 },
	qAdmin: { max: 100 },
	slugCategoria: { max: 30 }
} as const;

/** Límite del motivo de moderación del admin (texto recortado a 200). */
export const MODERACION_LIMITS = {
	motivo: { max: 200 }
} as const;

/** Paginación de los listados (feed del mundo, cartelera de postas y admin). */
export const PAGINACION_LIMITS = {
	feed: { defecto: 20, maximo: 50 },
	cartelera: { defecto: 100, maximo: 200 },
	admin: { defecto: 20, maximo: 100 }
} as const;
