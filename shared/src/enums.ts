// TYPE: Contract
// ROLE: Enums del dominio compartidos por backend y frontend.
// RESPONSIBILITY: Declarar los valores cerrados de cada enumeración y su frontera.
// DEFINED: TIPO_CUENTA, SEXO, ROL, VISIBILIDAD, TIPO_VINCULO, ESTADO_VINCULO, TIPO_OCUPANTE, CONTEXTO_MENSAJE, TIPO_OBJETO, TIPO_NOTIFICACION, MOTIVO_REPORTE, TOKEN_KIND.

// Fuente única de los picklists hoy sueltos en el backend
// (register: tipo_cuenta y sexo; admin: rol; reportes: estados).
// Los que aún no tienen tabla (vínculos, notificaciones, objetos) quedan como
// contrato a futuro: ningún código los exige todavía, pero cuando lleguen sus
// tablas usan estos valores sin redefinirlos.

// En uso hoy: users.tipo_cuenta, catálogo sexes, catálogo roles.
export const TIPO_CUENTA = ['persona', 'empresa'] as const;
export type TipoCuenta = (typeof TIPO_CUENTA)[number];

export const SEXO = ['masculino', 'femenino', 'otro'] as const;
export type Sexo = (typeof SEXO)[number];

export const ROL = ['admin', 'user'] as const;
export type Rol = (typeof ROL)[number];

/** Estados de un reporte (posta_reportes.estado; hoy pendiente|revisado|descartado). */
export const ESTADO_REPORTE = ['pendiente', 'revisado', 'descartado'] as const;
export type EstadoReporte = (typeof ESTADO_REPORTE)[number];

/** Contrato a futuro: quién puede ver un perfil o una posta (PRIV-01). */
export const VISIBILIDAD = ['publico', 'vecinos', 'privado'] as const;
export type Visibilidad = (typeof VISIBILIDAD)[number];

/** Contrato a futuro: vínculos entre usuarios (privacidad por grupos). */
export const TIPO_VINCULO = ['amistad', 'seguimiento', 'bloqueo', 'silencio'] as const;
export type TipoVinculo = (typeof TIPO_VINCULO)[number];

export const ESTADO_VINCULO = ['pendiente', 'aceptado', 'rechazado'] as const;
export type EstadoVinculo = (typeof ESTADO_VINCULO)[number];

/** Contrato a futuro: quién ocupa una parcela (MAPA-01: usuario o grupo). */
export const TIPO_OCUPANTE = ['usuario', 'grupo'] as const;
export type TipoOcupante = (typeof TIPO_OCUPANTE)[number];

/** Contrato a futuro: contexto de un mensaje del chat. */
export const CONTEXTO_MENSAJE = ['chat', 'encuentro', 'sistema'] as const;
export type ContextoMensaje = (typeof CONTEXTO_MENSAJE)[number];

/** Contrato a futuro: tipo de objeto en los items estructurados de una posta. */
export const TIPO_OBJETO = ['attribute', 'url', 'image', 'date', 'location'] as const;
export type TipoObjeto = (typeof TIPO_OBJETO)[number];

/** Contrato a futuro: tipos de notificación (SOC-06). */
export const TIPO_NOTIFICACION = ['mencion', 'adhesion', 'mensaje', 'reporte', 'sistema'] as const;
export type TipoNotificacion = (typeof TIPO_NOTIFICACION)[number];

/** Motivos cerrados para reportar (MOD-01: lista del dueño). */
export const MOTIVO_REPORTE = ['spam', 'estafa', 'acoso', 'contenido_sexual', 'violencia', 'datos_personales', 'otro'] as const;
export type MotivoReporte = (typeof MOTIVO_REPORTE)[number];

/** Objetos reportables en la tabla única `reportes` (MOD-01). */
export const OBJETO_REPORTE = ['posta', 'perfil', 'grupo', 'mensaje'] as const;
export type ObjetoReporte = (typeof OBJETO_REPORTE)[number];

/** Kinds de la tabla única `tokens` (FUND-01: sesión, verificación y recovery). */
export const TOKEN_KIND = ['session', 'email_verify', 'phone_verify', 'recovery'] as const;
export type TokenKind = (typeof TOKEN_KIND)[number];
