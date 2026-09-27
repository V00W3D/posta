// TYPE: Contract
// ROLE: Límites numéricos del dominio compartidos por backend-ts y frontend.
// RESPONSIBILITY: Declarar POSTA_LIMITS y MENSAJE_LIMITS como fuente única.
// DEFINED: POSTA_LIMITS, MENSAJE_LIMITS.

// Fuente única: antes vivían duplicados en frontend/src/lib/domain/posta.ts
// (POSTA_LIMITS, MENSAJE_LIMITS) y hardcodeados en los esquemas valibot del
// backend-ts. Los valores son los ya vigentes en ambos lados; cambiarlos es
// cambio de contrato y va por unidad propia.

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
