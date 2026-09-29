// TYPE: Contract
// ROLE: Esquema compartido de ajustes de privacidad y avisos (PRIV-02).
// RESPONSIBILITY: Declarar defaults y validación de user_ajustes para back+front.
// DEFINED: AJUSTES_DEFAULT, chequearAjustesPatch, Ajustes.

import { ErrorCampo } from './esquemas.ts';

export const MENSAJES_DE = ['todos', 'seguidos', 'nadie'] as const;
export type MensajesDe = (typeof MENSAJES_DE)[number];
export const VISIBILIDAD_DEFAULT = ['publica', 'seguidores', 'cercanos', 'solo_yo'] as const;
export type VisibilidadDefault = (typeof VISIBILIDAD_DEFAULT)[number];
export const AVISOS_CLAVES = [
	'seguidor_nuevo',
	'solicitud_seguimiento',
	'solicitud_aceptada',
	'adhesion',
	'mensaje_posta',
	'mensaje_directo',
	'resuelta',
	'invitacion_grupo',
	'solicitud_grupo',
	'moderacion'
] as const;
export type AvisoClave = (typeof AVISOS_CLAVES)[number];

export interface Ajustes {
	cuenta_privada: boolean;
	mensajes_de: MensajesDe;
	aparece_en_busqueda: boolean;
	mostrar_foto: boolean;
	mostrar_bio: boolean;
	visibilidad_default: VisibilidadDefault;
	avisos: Record<AvisoClave, boolean>;
}

export const AJUSTES_DEFAULT: Ajustes = {
	cuenta_privada: false,
	mensajes_de: 'todos',
	aparece_en_busqueda: true,
	mostrar_foto: true,
	mostrar_bio: true,
	visibilidad_default: 'publica',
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
		moderacion: true
	}
};

const CLAVES_TOP = new Set([
	'cuenta_privada',
	'mensajes_de',
	'aparece_en_busqueda',
	'mostrar_foto',
	'mostrar_bio',
	'visibilidad_default',
	'avisos'
]);

function esBool(v: unknown): v is boolean {
	return typeof v === 'boolean';
}

/** Valida un PATCH parcial: claves desconocidas o valores inválidos → ErrorCampo. */
export function chequearAjustesPatch(raw: unknown): Partial<Ajustes> {
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new ErrorCampo('ajustes', 'objeto requerido');
	const r = raw as Record<string, unknown>;
	for (const k of Object.keys(r)) if (!CLAVES_TOP.has(k)) throw new ErrorCampo(k, 'campo desconocido');
	const out: Partial<Ajustes> = {};
	if (r.cuenta_privada !== undefined) {
		if (!esBool(r.cuenta_privada)) throw new ErrorCampo('cuenta_privada', 'vale true o false');
		out.cuenta_privada = r.cuenta_privada;
	}
	if (r.mensajes_de !== undefined) {
		if (!(MENSAJES_DE as readonly string[]).includes(String(r.mensajes_de)))
			throw new ErrorCampo('mensajes_de', 'vale todos, seguidos o nadie');
		out.mensajes_de = r.mensajes_de as MensajesDe;
	}
	for (const k of ['aparece_en_busqueda', 'mostrar_foto', 'mostrar_bio'] as const) {
		if (r[k] !== undefined) {
			if (!esBool(r[k])) throw new ErrorCampo(k, 'vale true o false');
			(out as Record<string, boolean>)[k] = r[k] as boolean;
		}
	}
	if (r.visibilidad_default !== undefined) {
		if (!(VISIBILIDAD_DEFAULT as readonly string[]).includes(String(r.visibilidad_default)))
			throw new ErrorCampo('visibilidad_default', 'vale publica, seguidores, cercanos o solo_yo');
		out.visibilidad_default = r.visibilidad_default as VisibilidadDefault;
	}
	if (r.avisos !== undefined) {
		if (!r.avisos || typeof r.avisos !== 'object' || Array.isArray(r.avisos))
			throw new ErrorCampo('avisos', 'objeto requerido');
		const a = r.avisos as Record<string, unknown>;
		const nav: Partial<Record<AvisoClave, boolean>> = {};
		for (const k of Object.keys(a)) {
			if (!(AVISOS_CLAVES as readonly string[]).includes(k)) throw new ErrorCampo(`avisos.${k}`, 'aviso desconocido');
			if (!esBool(a[k])) throw new ErrorCampo(`avisos.${k}`, 'vale true o false');
			nav[k as AvisoClave] = a[k] as boolean;
		}
		out.avisos = nav as Partial<Ajustes>['avisos'];
	}
	return out;
}

/** Fusiona fila ausente/parcial con defaults (ausente = defaults). */
export function conDefaults(valores: unknown): Ajustes {
	const base = structuredClone(AJUSTES_DEFAULT);
	if (!valores || typeof valores !== 'object' || Array.isArray(valores)) return base;
	const v = valores as Record<string, unknown>;
	const out = { ...base, ...(v as Partial<Ajustes>) };
	out.avisos = { ...base.avisos, ...((v.avisos as object) ?? {}) };
	return out as Ajustes;
}
