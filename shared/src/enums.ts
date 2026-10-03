// TYPE: Contract
// ROLE: Enums del dominio compartidos por backend y frontend.
// RESPONSIBILITY: Declarar los valores cerrados de cada enumeración y su frontera.
// DEFINED: ACCOUNT_TYPE, SEX, ROLE, VISIBILITY, RELATIONSHIP_TYPE, RELATIONSHIP_STATUS, OCCUPANT_TYPE, MESSAGE_CONTEXT, OBJECT_TYPE, NOTIFICATION_TYPE, REPORT_REASON, TOKEN_KIND.

// Fuente única de los picklists hoy sueltos en el backend
// (register: tipo_cuenta y sexo; admin: rol; reportes: estados).
// Los que aún no tienen tabla (vínculos, notificaciones, objetos) quedan como
// contrato a futuro: ningún código los exige todavía, pero cuando lleguen sus
// tablas usan estos valores sin redefinirlos.

// En uso hoy: users.tipo_cuenta, catálogo sexes, catálogo roles.
/** Tipos de cuenta del alta (persona o empresa). */
export const ACCOUNT_TYPE = ['persona', 'empresa'] as const;
/** Tipo de cuenta del alta. */
export type AccountType = (typeof ACCOUNT_TYPE)[number];

/** Sexos admitidos en el alta. */
export const SEX = ['masculino', 'femenino', 'otro'] as const;
/** Sexo declarado en el alta. */
export type Sex = (typeof SEX)[number];

/** Roles de usuario (admin o user). */
export const ROLE = ['admin', 'user'] as const;
/** Rol de usuario. */
export type Role = (typeof ROLE)[number];

/** Estados de un reporte (posta_reportes.estado; hoy pendiente|revisado|descartado). */
export const REPORT_STATUS = ['pendiente', 'revisado', 'descartado'] as const;
export type ReportStatus = (typeof REPORT_STATUS)[number];

/** Contrato a futuro: quién puede ver un perfil o una posta (PRIV-01). */
export const VISIBILITY = ['publico', 'vecinos', 'privado'] as const;
export type Visibility = (typeof VISIBILITY)[number];

/** Contrato a futuro: vínculos entre usuarios (privacidad por grupos). */
export const RELATIONSHIP_TYPE = ['amistad', 'seguimiento', 'bloqueo', 'silencio'] as const;
export type RelationshipType = (typeof RELATIONSHIP_TYPE)[number];

/** Estados del vínculo entre dos usuarios. */
export const RELATIONSHIP_STATUS = ['pendiente', 'aceptado', 'rechazado'] as const;
/** Estado del vínculo entre dos usuarios. */
export type RelationshipStatus = (typeof RELATIONSHIP_STATUS)[number];

/** Contrato a futuro: quién ocupa una parcela (MAPA-01: usuario o grupo). */
export const OCCUPANT_TYPE = ['usuario', 'grupo'] as const;
export type OccupantType = (typeof OCCUPANT_TYPE)[number];

/** Contrato a futuro: contexto de un mensaje del chat. */
export const MESSAGE_CONTEXT = ['chat', 'encuentro', 'sistema'] as const;
export type MessageContext = (typeof MESSAGE_CONTEXT)[number];

/** Contrato a futuro: tipo de objeto en los items estructurados de una posta. */
export const OBJECT_TYPE = ['attribute', 'url', 'image', 'date', 'location'] as const;
export type ObjectType = (typeof OBJECT_TYPE)[number];

/** Contrato a futuro: tipos de notificación (SOC-06). */
export const NOTIFICATION_TYPE = ['mencion', 'adhesion', 'mensaje', 'reporte', 'sistema'] as const;
export type NotificationType = (typeof NOTIFICATION_TYPE)[number];

/** Motivos cerrados para reportar (MOD-01: lista del dueño). */
export const REPORT_REASON = ['spam', 'estafa', 'acoso', 'contenido_sexual', 'violencia', 'datos_personales', 'otro'] as const;
export type ReportReason = (typeof REPORT_REASON)[number];

/** Objetos reportables en la tabla única `reportes` (MOD-01). */
export const REPORT_OBJECT = ['posta', 'perfil', 'grupo', 'mensaje'] as const;
export type ReportObject = (typeof REPORT_OBJECT)[number];

/** Kinds de la tabla única `tokens` (FUND-01: sesión, verificación y recovery). */
export const TOKEN_KIND = ['session', 'email_verify', 'phone_verify', 'recovery'] as const;
export type TokenKind = (typeof TOKEN_KIND)[number];
