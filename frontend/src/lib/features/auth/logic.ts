// TYPE: Functional
// ROLE: Auth flow: caps, nav, code, login and register.
// RESPONSIBILITY: Login/register pages logic, verification code and nav.
// DEFINES: ver marcadores por bloque.
import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { ACCOUNT_LIMITS } from '$lib/contracts/limits';
import { esApiError } from '$lib/core/http';
import type { RegisterInput } from '$lib/features/auth/api';
import { comaALista } from '$lib/utils';
import { caida } from '$lib/voz/messages';

// ── auth-caps.ts: auth-caps.ts ──
/**
 * @module auth-caps
 * @description Bloq Mayús compartido para login/register: lee el estado real
 *              al enfocar (evento sintético, fiable) e invierte en cada
 *              pulsación de la tecla (getModifierState miente durante el
 *              propio evento en varios navegadores).
 */


/**
 * Activa la vigilancia. `leer` devuelve el estado actual (para $state).
 * Devuelve la limpieza para `onMount`.
 */
export const vigilarCaps = (fijar: (activo: boolean) => void, leer: () => boolean): () => void => {
	if (!browser) return () => {};
	const alEnfocar = (e: FocusEvent) => {
		if ((e.target as HTMLElement | null)?.tagName === 'INPUT') {
			fijar(new KeyboardEvent('keydown').getModifierState('CapsLock'));
		}
	};
	const tecla = (e: KeyboardEvent) => {
		if (e.key === 'CapsLock') fijar(!leer());
	};
	window.addEventListener('focusin', alEnfocar);
	window.addEventListener('keydown', tecla);
	return () => {
		window.removeEventListener('focusin', alEnfocar);
		window.removeEventListener('keydown', tecla);
	};
}

// ── auth-nav.ts: auth-nav.ts ──
/**
 * @module auth-nav
 * @description Navegación entre pantallas de auth: flechas del teclado
 *              (<- ->) y swipe horizontal en táctil. Login a la izquierda,
 *              register a la derecha: -> avanza, <- vuelve.
 */


/** Página adyacente según la página actual y la dirección (-1 atrás, +1 adelante). */
const adyacente = (ruta: string, direccion: 1 | -1): string | null => {
	if (ruta === '/login' && direccion === 1) return '/register';
	if (ruta === '/register' && direccion === -1) return '/login';
	return null;
}

/**
 * Activa la navegación auth en la página dada. Devuelve la limpieza
 * para `onMount` (quita el listener de teclado).
 */
export const activarAuthNav = (ruta: '/login' | '/register'): () => void => {
	if (!browser) return () => {};
	const teclado = (e: KeyboardEvent) => {
		if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
		if ((e.target as HTMLElement)?.tagName === 'INPUT' && e.key === 'ArrowLeft') return;
		if ((e.target as HTMLElement)?.tagName === 'INPUT' && e.key === 'ArrowRight') return;
		const destino = adyacente(ruta, e.key === 'ArrowRight' ? 1 : -1);
		if (destino) void goto(destino);
	};
	window.addEventListener('keydown', teclado);
	return () => window.removeEventListener('keydown', teclado);
}

/**
 * Acciones táctiles para el `<main>` de auth: swipe <- va a register,
 * swipe -> vuelve a login. Umbral 60px para no pelear con el scroll.
 */
export const swipeAuth = (nodo: HTMLElement, ruta: '/login' | '/register'): { destroy: () => void } => {
	let inicioX: number | null = null;
	const tocar = (e: TouchEvent) => {
		inicioX = e.touches[0].clientX;
	};
	const soltar = (e: TouchEvent) => {
		if (inicioX === null) return;
		const dx = e.changedTouches[0].clientX - inicioX;
		inicioX = null;
		if (Math.abs(dx) < 60) return;
		const destino = adyacente(ruta, dx < 0 ? 1 : -1);
		if (destino) void goto(destino);
	};
	nodo.addEventListener('touchstart', tocar, { passive: true });
	nodo.addEventListener('touchend', soltar, { passive: true });
	return {
		destroy: (): void => {
			nodo.removeEventListener('touchstart', tocar);
			nodo.removeEventListener('touchend', soltar);
		}
	};
}

// ── verify-codigo.ts:  Lógica pura del countdown de /verify (testeable sin Svelte). ──
/** mm:ss para el countdown de vencimiento. */
export const formatoTiempo = (s: number): string => {
	const n = Math.max(0, Math.floor(s));
	return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
}

// ── login.ts:  Lógica pura de la pantalla /login (redirect). ──
/** Destino tras login: solo ruta interna (/x, sin //); si no, /feed. */
export const destinoSeguro = (redirect: string | null): string => {
	if (redirect !== null && redirect.startsWith('/') && !redirect.startsWith('//')) return redirect;
	return '/feed';
}

// ── register.ts:  Lógica pura del formulario /register (payload y errores). ──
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
