// TYPE: Contract
// ROLE: Límites numéricos del dominio compartidos por backend y frontend.
// RESPONSIBILITY: Declarar los límites de postas, mensajes, cuenta, atributos y paginación como fuente única.
// DEFINED: POSTA_LIMITS, MENSAJE_LIMITS, CUENTA_LIMITS, ATRIBUTO_LIMITS, PAGINACION_LIMITS.

// Fuente única: antes vivían duplicados en frontend/src/lib/domain/posta.ts
// (POSTA_LIMITS, MENSAJE_LIMITS), hardcodeados en los esquemas valibot del
// backend (3/30/160/500/20) y en backend/src/modules/world/{atributos,service}.ts.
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

/** Paginación de los listados (feed del mundo, cartelera de postas y admin). */
export const PAGINACION_LIMITS = {
	feed: { defecto: 20, maximo: 50 },
	cartelera: { defecto: 100, maximo: 200 },
	admin: { defecto: 20, maximo: 100 }
} as const;
