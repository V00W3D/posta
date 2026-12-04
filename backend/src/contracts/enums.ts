// TYPE: Contract
// ROLE: Enums del dominio compartidos por backend y frontend.
// RESPONSIBILITY: Declarar los valores cerrados de cada enumeración y su frontera.
// DEFINED: ACCOUNT_TYPE, SEX, ROLE, REPORT_STATUS, REPORT_REASON, REPORT_OBJECT, TOKEN_KIND.

// Fuente única de los picklists hoy sueltos en el backend
// (register: tipo_cuenta y sexo; admin: rol; reportes: estados).

// En uso hoy: users.tipo_cuenta, catálogo sexes, catálogo roles.
/** Tipos de cuenta del alta (persona o empresa). */
export const ACCOUNT_TYPE = ['persona', 'empresa'] as const;

/** Sexos admitidos en el alta. */
export const SEX = ['masculino', 'femenino', 'otro'] as const;

/** Roles de usuario (admin o user). */
export const ROLE = ['admin', 'user'] as const;

/** Estados de un reporte (posta_reportes.estado; hoy pendiente|revisado|descartado). */
export const REPORT_STATUS = ['pendiente', 'revisado', 'descartado'] as const;
export type ReportStatus = (typeof REPORT_STATUS)[number];

/** Contrato a futuro: vínculos entre usuarios (privacidad por grupos). */

/** Motivos para reportar: `spam` es publicidad no pedida y `flood` repetir lo mismo. */
export const REPORT_REASON = [
	'spam',
	'flood',
	'estafa',
	'acoso',
	'contenido_sexual',
	'violencia',
	'datos_personales',
	'otro'
] as const;
/** Un motivo de reporte válido. */
export type ReportReason = (typeof REPORT_REASON)[number];

/** Objetos reportables en la tabla única `reportes` (MOD-01). */
export const REPORT_OBJECT = ['posta', 'perfil', 'grupo', 'mensaje'] as const;
export type ReportObject = (typeof REPORT_OBJECT)[number];

/** Kinds de la tabla única `tokens` (FUND-01: sesión, verificación y recovery). */
export const TOKEN_KIND = ['session', 'email_verify', 'recovery'] as const;
export type TokenKind = (typeof TOKEN_KIND)[number];
