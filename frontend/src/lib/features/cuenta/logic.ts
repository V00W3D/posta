// TYPE: Functional
// ROLE: Auth flow: caps, nav, code, login and register.
// RESPONSIBILITY: Login/crear-cuenta pages logic, verification code and nav.
// DEFINES: ver marcadores por bloque.
import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { ACCOUNT_LIMITS } from '$lib/contracts/limits';
import { esApiError } from '$lib/nucleo/http';
import type { RegisterInput } from '$lib/features/cuenta/api';
import { comaALista } from '$lib/utils';
import { caida } from '$lib/voz/messages';

// ── auth-caps.ts: auth-caps.ts ──
/**
 * @module auth-caps
 * @description Bloq Mayús compartido para login/crear-cuenta: lee el estado real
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
	if (ruta === '/ingresar' && direccion === 1) return '/crear-cuenta';
	if (ruta === '/crear-cuenta' && direccion === -1) return '/ingresar';
	return null;
}

/**
 * Activa la navegación auth en la página dada. Devuelve la limpieza
 * para `onMount` (quita el listener de teclado).
 */
export const activarAuthNav = (ruta: '/ingresar' | '/crear-cuenta'): () => void => {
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
export const swipeAuth = (nodo: HTMLElement, ruta: '/ingresar' | '/crear-cuenta'): { destroy: () => void } => {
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

// ── verify-codigo.ts:  Lógica pura del countdown de /verificar (testeable sin Svelte). ──
/** mm:ss para el countdown de vencimiento. */
export const formatoTiempo = (s: number): string => {
	const n = Math.max(0, Math.floor(s));
	return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
}

// ── login.ts:  Lógica pura de la pantalla /ingresar (redirect). ──
/** Destino tras login: solo ruta interna (/x, sin //); si no, /inicio. */
export const destinoSeguro = (redirect: string | null): string => {
	if (redirect !== null && redirect.startsWith('/') && !redirect.startsWith('//')) return redirect;
	return '/inicio';
}

// ── register.ts:  Lógica pura del formulario /crear-cuenta (payload y errores). ──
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
	/** LEG-01: casilla de términos (obligatoria) y declaración de 13+ (obligatoria). */
	aceptaTerminos: boolean;
	mayor13: boolean;
}

/**
 * Convierte el formulario al payload de POST /crear-cuenta.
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
 * Traduce el fallo de POST /crear-cuenta a mensaje junto al campo.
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


// ── routes:login-ui.ts (plegado: lógica de ruta en auth/logic) ──
// TYPE: Functional
// ROLE: Lógica pura de la pantalla /ingresar (UI-03).
// RESPONSIBILITY: Nombres de destino, cuenta regresiva y fecha de suspensión.
// MAIN OPERATION: nameDestino + formatearCuentaRegresiva + formatearFechaSuspension.

import { safeFormatDate } from '$lib/utils';

/** Nombre amable del destino de `?redirect=` para la línea contextual. */
export const nameDestino = (redirect: string | null): string | null => {
	if (redirect === null || !redirect.startsWith('/') || redirect.startsWith('//')) return null;
	const base = redirect.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
	const conocidos: Record<string, string> = {
		'/guardados': 'Guardados',
		'/publicar': 'Publicar',
		'/ajustes': 'Ajustes',
		'/inicio': 'Feed',
		'/verificar': 'Verificación',
		'/tablero': 'Tablero'
	};
	if (conocidos[base] !== undefined) return conocidos[base];
	if (base.startsWith('/persona/')) {
		const quien = base.slice('/persona/'.length);
		return quien ? `el perfil de ${quien}` : null;
	}
	if (base.startsWith('/postas/')) return 'la publicación que pediste';
	if (redirect.includes('post=')) return 'la publicación que pediste';
	if (base.startsWith('/grupos/')) return 'el grupo que pediste';
	return 'la página que pediste';
}

/** Segundos → "M:SS" para la cuenta regresiva del 429. */
export const formatearCuentaRegresiva = (segundos: number): string => {
	const s = Math.max(0, Math.floor(segundos));
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** ISO de `hasta` → fecha corta DIS-33 ("12 oct"); null si no se puede leer. */
export const formatearFechaSuspension = (until: string | null | undefined): string | null => {
	if (until == null || until === '') return null;
	const fecha = new Date(until);
	if (Number.isNaN(fecha.getTime())) return null;
	return safeFormatDate(until);
}


// ── routes:verificacion.ts (plegado: lógica de ruta en auth/logic) ──
// TYPE: Functional
// ROLE: Lógica pura de la pantalla /verificar (UI-04), testeable sin Svelte.
// RESPONSIBILITY: Enmascarar destino y leer intentos restantes del error.
// MAIN OPERATION: enmascararEmail, enmascararTelefono, intentosDe — puras.

/** Muestra m***@dominio: primera letra + asteriscos, nunca el email completo. */
export const maskEmail = (email: string): string => {
	const [localPart, domain] = email.split('@');
	if (!domain || !localPart) return '***@***';
	const head = localPart.charAt(0) || '*';
	return `${head}***@${domain}`;
}

/** Muestra solo los últimos 2 dígitos del teléfono. */
export const maskPhone = (phone: string): string => {
	const digits = phone.replace(/\D/g, '');
	if (digits.length < 2) return '***';
	return `***${digits.slice(-2)}`;
}

/** Lee "quedan N intentos" del mensaje del backend; null si no lo dice. */
export const intentosDe = (message: string): number | null => {
	const match = message.match(/(\d+)\s+intentos?/i);
	return match ? Number(match[1]) : null;
}


// ── routes:recovery-ui.ts (plegado: lógica de ruta en auth/logic) ──
/**
 * @module recovery-ui
 * @description Lógica pura del recupero (UI-05): textos fijos sin oráculo,
 *              lectura del token desde la URL y detección de enlace vencido.
 *              La URL se limpia con `replaceState` para que el token no quede
 *              en el historial ni se envíe a terceros.
 */

/** Aviso fijo tras pedir el enlace: idéntico exista o no la cuenta. */
export const AVISO_ENLACE_ENVIADO =
	'Si ese email existe, te mandamos un enlace. Puede tardar unos minutos.';

/** Título tarjeta pantalla 1. */
export const TITULO_PEDIR = '¿OLVIDASTE TU CONTRASEÑA?';

/** Título tarjeta pantalla 2. */
export const TITULO_ELEGIR = 'Elegí una contraseña nueva';

/** Mensaje de enlace vencido o usado. */
export const MENSAJE_ENLACE_VENCIDO = 'Este enlace ya no sirve.';

/** Mensaje de éxito del reseteo. */
export const MENSAJE_EXITO = 'Contraseña cambiada. Ya podés ingresar.';

/**
 * Lee el token de `?token=` de una URL.
 *
 * @param search - Query string (`location.search`).
 * @returns El token recortado o cadena vacía si no hay.
 */
/** Lee el token de `?token=` de una URL. */
export const leerToken = (search: string): string => {
	const params = new URLSearchParams(search);
	return (params.get('token') ?? '').trim();
}

/**
 * Limpia el token de la URL sin recargar (no queda en el historial).
 *
 * @param url - Href actual.
 * @returns Href sin el parámetro `token`.
 */
/** Limpia el token de la URL sin recargar (no queda en el historial). */
export const urlSinToken = (url: string): string => {
	const u = new URL(url);
	u.searchParams.delete('token');
	return u.toString();
}

/**
 * Decide si mostrar la tarjeta de enlace vencido: sin token o con error
 * de token del backend (inválido, vencido o reutilizado: mismo 400).
 *
 * @param token - Token ya leído de la URL.
 * @param errorToken - Si el último fallo fue por el token.
 * @returns `true` si corresponde la tarjeta con candado.
 */
/** Decide si mostrar la tarjeta de enlace vencido: sin token o con error de token. */
export const esEnlaceVencido = (token: string, errorToken: boolean): boolean => {
	return token.length === 0 || errorToken;
}

/**
 * El código de error del backend habla del token (y no de la clave).
 *
 * @param code - `code` del error de la API.
 * @returns `true` si el fallo es del token.
 */
/** El código de error del backend habla del token (y no de la clave). */
export const esErrorDeToken = (code: string | undefined): boolean => {
	if (!code) return true;
	return /token|enlace|expir|venc|usado|invalid/i.test(code);
}
