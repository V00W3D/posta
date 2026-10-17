// GENERADO por bun scripts/gen.ts contracts — no editar a mano.
// Fuente única: backend/src/contracts/ajustes.ts (blocks marcados para espejo).
// Lo propio del frontend vive abajo, tras // @manual.

/** Quiénes pueden escribir mensajes directos a la cuenta. */
export const MESSAGES_FROM = ['todos', 'seguidos', 'nadie'] as const;

/** Origen permitido de mensajes directos. */
export type MessagesFrom = (typeof MESSAGES_FROM)[number];

/** Visibilidad por defecto de las publicaciones nuevas. */
export const DEFAULT_VISIBILITY = ['publica', 'seguidores'] as const;

/** Visibilidad por defecto de las publicaciones nuevas. */
export type DefaultVisibility = (typeof DEFAULT_VISIBILITY)[number];

/** Claves de avisos configurables de la cuenta. */
export const NOTICE_KEYS = [
	'seguidor_nuevo',
	'solicitud_seguimiento',
	'solicitud_aceptada',
	'adhesion',
	'mensaje_posta',
	'mensaje_directo',
	'resuelta',
	'invitacion_grupo',
	'solicitud_grupo',
	'moderacion',
	'evento_manana',
	'verificacion'
] as const;

/** Clave de un aviso configurable de la cuenta. */
export type NoticeKey = (typeof NOTICE_KEYS)[number];

/** Ajustes de privacidad y avisos de la cuenta. */
export type Settings = {
	laya_off: boolean;
	cuenta_privada: boolean;
	mensajes_de: MessagesFrom;
	aparece_en_busqueda: boolean;
	mostrar_foto: boolean;
	mostrar_bio: boolean;
	mostrar_reputacion: boolean;
	mostrar_memoria: boolean;
	visibilidad_default: DefaultVisibility;
	excluidos_default: string[];
	avisos: Record<NoticeKey, boolean>;
};

/** Ajustes con los que arranca una cuenta nueva. */
export const SETTINGS_DEFAULT: Settings = {
	laya_off: false,
	cuenta_privada: false,
	mensajes_de: 'todos',
	aparece_en_busqueda: true,
	mostrar_foto: true,
	mostrar_bio: true,
	mostrar_reputacion: true,
	mostrar_memoria: false,
	visibilidad_default: 'publica',
	excluidos_default: [],
	avisos: {
		seguidor_nuevo: true,
		solicitud_seguimiento: true,
		solicitud_aceptada: true,
		adhesion: true,
		mensaje_posta: true,
		mensaje_directo: true,
		resuelta: true,
		invitacion_grupo: true,
		solicitud_grupo: true,
		moderacion: true,
		evento_manana: true,
		verificacion: true
	}
};

// @manual
