// GENERADO por bun scripts/gen-contracts.ts — no editar a mano.
// Fuente única: backend/src/contracts/limites.ts (blocks marcados para espejo).
// Lo propio del frontend vive abajo, tras // @manual.

import type {} from 'valibot';

/** Límites del dominio (backend: CHECK + valibot; frontend: atributos HTML). */
export const POST_LIMITS = {
	title: { min: 3, max: 120 },
	cuerpo: { max: 2000 },
	fotos: { max: 6 }
} as const;

/** Límites del chat (backend: valibot; encuentro 1–200 cada campo). */
export const MESSAGE_LIMITS = {
	cuerpo: { min: 1, max: 1000 },
	meetup: { min: 1, max: 200 }
} as const;

/** Límites de la cuenta (register, login, foto y bio del perfil). */
export const ACCOUNT_LIMITS = {
	username: { min: 3, max: 30 },
	email: { max: 320 },
	clave: { min: 8 },
	telefono: { min: 7, max: 20 },
	bio: { max: 280 },
	foto: { max: 500 },
	nombre: { min: 1, max: 100 },
	apellidos: { min: 1, max: 10 },
	segundosNames: { max: 10 }
} as const;

/** Límites de los atributos libres del perfil (PUT /cuenta/atributos). */
export const ATTRIBUTE_LIMITS = {
	set: { max: 20 },
	clave: { min: 1, max: 30 },
	valor: { min: 1, max: 30 }
} as const;

/** Límites de los grupos (crear/editar: slug 3–30, nombre 1–80; bio y foto reusan ACCOUNT_LIMITS). */
export const GROUP_LIMITS = {
	slug: { min: 3, max: 30 },
	nombre: { min: 1, max: 80 }
} as const;

/** Límites de las categorías del admin (slug 2–40, etiqueta 2–60). */
export const CATEGORY_LIMITS = {
	slug: { min: 2, max: 40 },
	label: { min: 2, max: 60 }
} as const;

/** Límites de los reportes (motivo 1–200, detalle opcional de hasta 200). */
export const REPORT_LIMITS = {
	motivo: { min: 1, max: 200 },
	detalle: { max: 200 }
} as const;

/** Límite del motivo de moderación del admin (texto recortado a 200). */
export const MODERATION_LIMITS = {
	motivo: { max: 200 }
} as const;

// @manual
/** Paginación de los listados (feed del mundo, cartelera de postas y admin). */
export const PAGINATION_LIMITS = {
	feed: { defecto: 20, maximo: 50 },
	cartelera: { defecto: 100, maximo: 200 },
	admin: { defecto: 20, maximo: 100 }
} as const;
