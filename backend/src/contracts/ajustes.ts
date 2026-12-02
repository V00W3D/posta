// TYPE: Contract
// ROLE: Esquema compartido de ajustes de privacidad y avisos (PRIV-02).
// RESPONSIBILITY: Declarar defaults y validación de user_ajustes para back+front.
// DEFINED: SETTINGS_DEFAULT, checkSettingsPatch, Settings.

import { fieldError } from './esquemas.ts';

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

const CLAVES_TOP = new Set([
	'laya_off',
	'cuenta_privada',
	'mensajes_de',
	'aparece_en_busqueda',
	'mostrar_foto',
	'mostrar_bio',
	'mostrar_reputacion',
	'mostrar_memoria',
	'visibilidad_default',
	'excluidos_default',
	'avisos'
]);

const esBool = (v: unknown): v is boolean => {
	return typeof v === 'boolean';
}

/** Valida un PATCH parcial: claves desconocidas o valores inválidos → FieldError. */
export const checkSettingsPatch = (raw: unknown): Partial<Settings> => {
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw fieldError('ajustes', 'objeto requerido');
	const r = raw as Record<string, unknown>;
	for (const k of Object.keys(r)) if (!CLAVES_TOP.has(k)) throw fieldError(k, 'campo desconocido');
	const out: Partial<Settings> = {};
	if (r.laya_off !== undefined) {
		if (!esBool(r.laya_off)) throw fieldError('laya_off', 'vale true o false');
		out.laya_off = r.laya_off;
	}
	if (r.cuenta_privada !== undefined) {
		if (!esBool(r.cuenta_privada)) throw fieldError('cuenta_privada', 'vale true o false');
		out.cuenta_privada = r.cuenta_privada;
	}
	if (r.mensajes_de !== undefined) {
		if (!(MESSAGES_FROM as readonly string[]).includes(String(r.mensajes_de)))
			throw fieldError('mensajes_de', 'vale todos, seguidos o nadie');
		out.mensajes_de = r.mensajes_de as MessagesFrom;
	}
	for (const k of ['aparece_en_busqueda', 'mostrar_foto', 'mostrar_bio', 'mostrar_reputacion', 'mostrar_memoria'] as const) {
		if (r[k] !== undefined) {
			if (!esBool(r[k])) throw fieldError(k, 'vale true o false');
			(out as Record<string, boolean>)[k] = r[k] as boolean;
		}
	}
	if (r.visibilidad_default !== undefined) {
		if (!(DEFAULT_VISIBILITY as readonly string[]).includes(String(r.visibilidad_default)))
			throw fieldError('visibilidad_default', 'vale publica, seguidores, cercanos o solo_yo');
		out.visibilidad_default = r.visibilidad_default as DefaultVisibility;
	}
	if (r.excluidos_default !== undefined) {
		if (!Array.isArray(r.excluidos_default)) throw fieldError('excluidos_default', 'lista de usuarios o grupos');
		const items = [...new Set(r.excluidos_default.map((u) => String(u).trim().toLowerCase().replace(/^@+/, '')).filter(Boolean))];
		if (items.length > 50) throw fieldError('excluidos_default', 'como máximo 50');
		if (items.some((u) => u.length > 60)) throw fieldError('excluidos_default', 'nombres de hasta 60 caracteres');
		out.excluidos_default = items;
	}
	if (r.avisos !== undefined) {
		if (!r.avisos || typeof r.avisos !== 'object' || Array.isArray(r.avisos))
			throw fieldError('avisos', 'objeto requerido');
		const a = r.avisos as Record<string, unknown>;
		const nav: Partial<Record<NoticeKey, boolean>> = {};
		for (const k of Object.keys(a)) {
			if (!(NOTICE_KEYS as readonly string[]).includes(k)) throw fieldError(`avisos.${k}`, 'aviso desconocido');
			if (!esBool(a[k])) throw fieldError(`avisos.${k}`, 'vale true o false');
			nav[k as NoticeKey] = a[k] as boolean;
		}
		out.avisos = nav as Partial<Settings>['avisos'];
	}
	return out;
}

/** Fusiona fila ausente/parcial con defaults (ausente = defaults). */
export const withDefaults = (values: unknown): Settings => {
	const base = structuredClone(SETTINGS_DEFAULT);
	if (!values || typeof values !== 'object' || Array.isArray(values)) return base;
	const v = values as Record<string, unknown>;
	const out = { ...base, ...(v as Partial<Settings>) };
	out.avisos = { ...base.avisos, ...((v.avisos as object) ?? {}) };
	return out as Settings;
}
