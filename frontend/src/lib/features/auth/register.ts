// TYPE: Functional
// ROLE: Lógica pura del formulario /register (payload y errores).
// RESPONSIBILITY: Armar el payload de registro y mapear errores HTTP a campos.
// MAIN OPERATION: armarRegistro + describirErrorRegistro (sin DOM ni fetch).

import { comaALista } from '$lib/utils/forms';
import { caida } from '$lib/voz/messages';
import { ACCOUNT_LIMITS } from '$lib/contracts/limits';
import type { RegisterInput } from '$lib/features/auth/api';
import { esApiError } from '$lib/core/http';
import { carasCubo, tintaCubo } from '$lib/features/world';

/** Valores crudos del formulario tal cual los escribe el visitante. */
export type RegistroCrudo = {
	username: string;
	email: string;
	password: string;
	firstName: string;
	middleNames: string;
	lastNames: string;
	phone: string;
	sex: string;
	accountType: 'persona' | 'empresa';
	/** LEG-01: casilla de términos (obligatoria) y declaración de 13+ (obligatoria). */
	aceptaTerminos: boolean;
	mayor13: boolean;
}

/**
 * Convierte el formulario al payload de POST /register.
 * @param v - Valores crudos del formulario.
 * @returns Payload listo para la API.
 */
/** Símbolo exportado `armarRegistro`. */
export const armarRegistro = (v: RegistroCrudo): RegisterInput => {
	const phone = v.phone.trim();
	return {
		username: v.username.trim(),
		email: v.email.trim(),
		password: v.password,
		first_name: v.firstName.trim(),
		middle_names: comaALista(v.middleNames),
		last_names: comaALista(v.lastNames),
		...(phone ? { phone } : {}),
		sex: v.sex,
		tipo_cuenta: v.accountType,
		acepta_terminos: v.aceptaTerminos,
		mayor_13: v.mayor13
	};
}

/** Error ya clasificado para la pantalla: campo afectado y mensaje a mostrar. */
export type ErrorRegistro = {
	campo: 'username' | 'email' | 'password' | 'phone' | null;
	mensaje: string;
}

/** Normaliza el campo que manda la API al nombre del input (`user`→`username`). */
const normalizarCampo = (field: string | undefined): ErrorRegistro['campo'] => {
	if (field === 'username' || field === 'user') return 'username';
	if (field === 'email') return 'email';
	if (field === 'password') return 'password';
	if (field === 'phone') return 'phone';
	return null;
}

/**
 * Traduce el fallo de POST /register a mensaje junto al campo.
 * @param e - Error HTTP de la API.
 * @returns Campo afectado y mensaje a mostrar.
 */
/** Símbolo exportado `describirErrorRegistro`. */
export const describirErrorRegistro = (e: unknown): ErrorRegistro => {
	if (esApiError(e) && e.status === 429)
		return { campo: null, mensaje: 'Demasiados intentos: esperá e intentá de nuevo.' };
	if (esApiError(e) && e.status === 409) {
		const campo = normalizarCampo(e.field);
		if (campo === 'username')
			return { campo, mensaje: 'Ese nombre de usuario ya está ocupado.' };
		if (campo === 'email')
			return { campo, mensaje: 'Ese email ya tiene cuenta. Probá con otro o iniciá sesión.' };
		const mensaje = e instanceof Error ? e.message : caida('crear tu cuenta.');
		return { campo, mensaje };
	}
	if (esApiError(e) && e.status === 400 && e.field) {
		const campo = normalizarCampo(e.field);
		return { campo, mensaje: e.message };
	}
	const mensaje = e instanceof Error ? e.message : caida('crear tu cuenta.');
	return { campo: null, mensaje };
}

/**
 * Sugiere un nombre alternativo ante un 409 de username: sanea la base
 * (minúsculas, sin @ ni espacios) y le agrega `_2`. Si la base queda
 * vacía o ya termina en `_N`, igual devuelve una variante válida.
 *
 * @param base - Username que chocó (puede traer @ o mayúsculas).
 * @returns Sugerencia válida de 3–30 caracteres.
 */
/** Símbolo exportado `sugerirUsuario`. */
export const sugerirUsuario = (base: string): string => {
	const limpio = base.replace(/^@+/, '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/_+/g, '_').replace(/^_+|_+$/g, '');
	const raiz = (limpio || 'usuario').slice(0, ACCOUNT_LIMITS.username.max - 3);
	const m = raiz.match(/_(\d+)$/);
	if (m) return `${raiz.slice(0, raiz.length - m[0].length)}_${Number(m[1]) + 1}`.slice(0, ACCOUNT_LIMITS.username.max);
	return `${raiz}_2`;
}

/** Nivel 0–4 de la barra de fuerza del registro (4 tramos, UI-02). */
export type FuerzaRegistro = {
	nivel: number;
	etiqueta: '' | 'Débil' | 'Aceptable' | 'Buena' | 'Muy buena';
}

/**
 * Mide la fuerza solo para mostrar (nunca bloquea): sin 8 caracteres
 * no hay veredicto; con 8+, cada grupo distinto (mayúscula, minúscula,
 * dígito, símbolo) suma un tramo hasta 4.
 *
 * @param password - Contraseña a medir.
 * @returns Nivel 0–4 y su etiqueta.
 */
/** Símbolo exportado `fuerzaRegistro`. */
export const fuerzaRegistro = (password: string): FuerzaRegistro => {
	if (password.length < 8) return { nivel: 0, etiqueta: '' };
	const groups = [/[A-Z]/, /[a-z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(password)).length;
	const nivel = Math.max(1, Math.min(4, groups)) as FuerzaRegistro['nivel'];
	const etiqueta = (['', 'Débil', 'Aceptable', 'Buena', 'Muy buena'] as const)[nivel] as FuerzaRegistro['etiqueta'];
	return { nivel, etiqueta };
}

/** Retraso de la vista previa en vivo (CU-UI-02-02: 150 ms). */
export const RETRASO_VISTA_PREVIA_MS = 150;

/**
 * Inicial de la vista previa: mayúscula del username saneado, o '?' si aún
 * no es válido (el cubo sigue neutro). Sin DOM: la página la pinta con el
 * mismo cubo del mapa.
 *
 * @param username - Lo que la persona escribió.
 * @returns Inicial en mayúscula o '?'.
 */
/** Símbolo exportado `inicialVistaPrevia`. */
export const inicialVistaPrevia = (username: string): string => {
	const limpio = username.trim().replace(/^@+/, '');
	if (!/^[A-Za-z0-9_]{3,30}$/.test(limpio)) return '?';
	return limpio[0]!.toUpperCase();
}

/**
 * Tinta de la vista previa: el mismo `tintaCubo` del mapa según el tipo
 * de cuenta (empresa → tinta de empresa, persona → marfil).
 *
 * @param tipoCuenta - Selector Persona / Empresa o club.
 * @returns Hex de la tinta base.
 */
/** Símbolo exportado `tintaVistaPrevia`. */
export const tintaVistaPrevia = (accountType: 'persona' | 'empresa'): string => {
	return tintaCubo({ username: '', tipo_cuenta: accountType, n_posts: 0 });
}

/** Caras (tapa/izquierda/derecha) de la vista previa, del mismo `carasCubo` del mapa. */
export const carasVistaPrevia = (accountType: 'persona' | 'empresa'): {
	tapa: string;
	izquierda: string;
	derecha: string;
} => {
	return carasCubo(tintaVistaPrevia(accountType));
}
