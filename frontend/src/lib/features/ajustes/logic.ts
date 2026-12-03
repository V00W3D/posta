// TYPE: Functional
// ROLE: Settings pages logic: data, security, appearance and push.
// RESPONSIBILITY: Account data, security, notifications, sections, theme and push.
// DEFINES: ver marcadores por bloque.
import { NOTICE_KEYS, type NoticeKey } from '$lib/contracts/settings';
import { http } from '$lib/nucleo/http';
import { Rutas } from '$lib/nucleo/rutas';
import { loginUrl } from '$lib/features/postas';

// ── datos.ts:  Reglas puras de Mis datos y baja de cuenta (UI-18) ──
/** Aviso exacto de la card cuando ya se pidió la copia hoy (CU-UI-18-02). */
export const AVISO_COPIA_DIARIA = 'Podés pedir una copia por día.';

/**
 * Un 429 al pedir la copia es el límite diario, no un error genérico.
 * @param status - Status HTTP de la respuesta.
 * @returns True si es el límite diario de copia.
 */
/** Símbolo exportado `esLimiteDiarioDeDatos`. */
export const esLimiteDiarioDeDatos = (status: number): boolean => {
	return status === 429;
}

// ── seguridad.ts:  Reglas puras de la sección Seguridad de /ajustes (UI-14) ──
/**
 * La sesión actual se marca y no se cierra desde la lista.
 * @param actual - True si es la sesión actual.
 * @returns True si se puede cerrar esa sesión.
 */
/** Símbolo exportado `puedeCerrarSesion`. */
export const puedeCerrarSesion = (actual: boolean): boolean => {
	return !actual;
}

// ── notifications-settings.ts: notifications-settings.ts ──
/**
 * @module avisos-ajustes
 * @description Tabla de avisos de /ajustes/avisos (UI-16): los tipos de
 *              SOC-13 con un interruptor (En la app). El backend (PRIV-04)
 *              guarda un booleano por tipo que corta el aviso en la app.
 *              Puro y testeable; el .svelte solo renderiza.
 */


/** Tipo de aviso con clave del backend y título rioplatense. */
export type TipoAviso = {
	clave: NoticeKey;
	titulo: string;
}

/** Títulos rioplatenses por clave (lo propio del frontend; las claves y el orden vienen del backend). */
const TITULOS: Record<NoticeKey, string> = {
	seguidor_nuevo: 'Nuevo seguidor',
	solicitud_seguimiento: 'Solicitud de seguimiento',
	solicitud_aceptada: 'Solicitud aceptada',
	adhesion: 'Adhesiones',
	mensaje_posta: 'Mensajes en mis publicaciones',
	mensaje_directo: 'Mensajes directos',
	resuelta: 'Publicación resuelta',
	invitacion_grupo: 'Invitación a grupo',
	solicitud_grupo: 'Solicitud de grupo',
	moderacion: 'Moderación',
	evento_manana: 'Evento mañana',
	verificacion: 'Confirmación de trato'
};

/** Los tipos de SOC-13: claves y orden del backend, títulos del frontend. */
export const TIPOS_AVISO: TipoAviso[] = NOTICE_KEYS.map((clave) => ({ clave, titulo: TITULOS[clave] }));

/** Mapa de avisos: clave del tipo → habilitado o no. */
export type MapaAvisos = Record<string, boolean>;

/**
 * Aplica un interruptor sin mutar el mapa original.
 * @param avisos - Mapa actual de avisos.
 * @param key - Clave del tipo a cambiar.
 * @param valor - Nuevo valor del interruptor.
 * @returns Mapa nuevo con el cambio aplicado.
 */
/** Símbolo exportado `alternarAviso`. */
export const alternarAviso = (avisos: MapaAvisos, key: string, valor: boolean): MapaAvisos => {
	return { ...avisos, [key]: valor };
}

/**
 * Arma el body del PATCH /me/ajustes para un interruptor.
 * @param avisos - Mapa actual de avisos.
 * @param key - Clave del tipo a cambiar.
 * @param valor - Nuevo valor del interruptor.
 * @returns Body con el mapa actualizado.
 */
/** Símbolo exportado `patchAvisos`. */
export const patchAvisos = (avisos: MapaAvisos, key: string, valor: boolean): { avisos: MapaAvisos } => {
	return { avisos: alternarAviso(avisos, key, valor) };
}

// ── secciones.ts:  Secciones y reglas de navegación de /ajustes ──
/** Sección de /ajustes. Id coincide con la URL (/ajustes/privacidad). */
export type AjusteSeccion = {
	id:
		| 'perfil'
		| 'seguridad'
		| 'privacidad'
		| 'avisos'
		| 'bloqueados'
		| 'apariencia'
		| 'datos'
		| 'peligrosa';
	titulo: string;
	/** Palabras que encuentra el buscador de ajustes. */
	keys: string;
	peligro?: boolean;
}

/** Catálogo de secciones de /ajustes con sus claves de búsqueda. */
export const AJUSTES_SECCIONES: AjusteSeccion[] = [
	{ id: 'perfil', titulo: 'Perfil', keys: 'perfil foto bio nombres atributos datos mapa empresa' },
	{ id: 'seguridad', titulo: 'Seguridad', keys: 'seguridad contraseña clave email teléfono sesiones verificación verificar' },
	{ id: 'privacidad', titulo: 'Privacidad', keys: 'privacidad privada mensajes búsqueda foto bio postas visibilidad' },
	{ id: 'avisos', titulo: 'Avisos', keys: 'avisos notificaciones email app canales' },
	{ id: 'bloqueados', titulo: 'Bloqueados y silenciados', keys: 'bloqueados silenciados bloquear silenciar' },
	{ id: 'apariencia', titulo: 'Apariencia', keys: 'apariencia tema claro oscuro automático movimiento' },
	{ id: 'datos', titulo: 'Mis datos', keys: 'datos descargar exportar cuenta' },
	{ id: 'peligrosa', titulo: 'Zona de peligro', keys: 'baja peligro eliminar cuenta sesiones', peligro: true }
];

/** Id de sección de ajustes (coincide con la URL). */
export type AjusteSeccionId = AjusteSeccion['id'];

/** Ayuda contextual (CD 280px) por sección: 2 líneas + enlace. */
export const AYUDA_AJUSTES: Record<AjusteSeccionId, { titulo: string; texto: string; enlace: string; enlaceTexto: string }> = {
	perfil: { titulo: 'Qué ve la gente', texto: 'Tu foto y tu nombre van en cada publicación. La bio y los datos extra, sólo en tu perfil.', enlace: '/inicio', enlaceTexto: 'Ver mi perfil' },
	seguridad: { titulo: 'Tu seguridad', texto: 'Si no reconocés una sesión, cerrala. Cambiar la contraseña cierra las demás sesiones.', enlace: '/ajustes/seguridad', enlaceTexto: 'Ver dispositivos' },
	privacidad: { titulo: '¿Cuenta privada?', texto: 'Con cuenta privada aprobás a cada seguidor. Nadie ve tus publicaciones sin tu permiso.', enlace: '/ajustes/bloqueados', enlaceTexto: 'Ver bloqueados' },
	avisos: { titulo: 'Dónde llegan', texto: 'Los avisos por correo salen a tu email. Los de la app llegan a la campana mientras está abierta.', enlace: '/notificaciones', enlaceTexto: 'Ver avisos' },
	bloqueados: { titulo: 'Bloqueos', texto: 'Una cuenta bloqueada no te escribe ni te avisa. Silenciar solo apaga sus avisos.', enlace: '/ajustes/privacidad', enlaceTexto: 'Ver privacidad' },
	apariencia: { titulo: 'Apariencia', texto: 'El tema se guarda en este dispositivo. Automático sigue tu sistema.', enlace: '/inicio', enlaceTexto: 'Probar en el feed' },
	datos: { titulo: 'Tus datos', texto: 'Podés descargar todo lo tuyo antes de irte. Se baja un archivo directo, válido 24 horas.', enlace: '/ajustes/peligrosa', enlaceTexto: 'Ver zona de peligro' },
	peligrosa: { titulo: 'Dar de baja', texto: 'Tu cuenta se apaga 30 días: si volvés a entrar, se restaura. Después se borra.', enlace: '/ajustes/datos', enlaceTexto: 'Leer antes en mi cuenta' }
};

/** Versión visible en BI. Fuente única: package.json en build; acá el fallback. */
export const APP_VERSION = '0.1.0';

/**
 * Mueve el índice de sección con reborde (teclado ←/→).
 * @param actual - Índice actual.
 * @param delta - Dirección del movimiento (1 o -1).
 * @param total - Cantidad de secciones.
 * @returns Nuevo índice con reborde.
 */
/** Símbolo exportado `moverSeccion`. */
export const moverSeccion = (actual: number, delta: 1 | -1, total: number): number => {
	if (total <= 0) return -1;
	return (actual + delta + total) % total;
}

/**
 * Decide si un visitante va a login con redirect a /ajustes.
 * @param listo - True si la sesión ya cargó.
 * @param autenticado - True si hay sesión.
 * @param destino - Destino del redirect tras login.
 * @returns URL de login o null si no hay que redirigir.
 */
/** Símbolo exportado `redirectLogin`. */
export const redirectLogin = (listo: boolean, autenticado: boolean, destino = '/ajustes'): string | null => {
	if (!listo) return null;
	return autenticado ? null : `/ingresar?redirect=${destino}`;
}

/**
 * URL enlazable de cada sección (/ajustes o /ajustes/:id).
 * @param id - Id de la sección.
 * @returns URL de la sección.
 */
/** Símbolo exportado `urlSeccion`. */
export const urlSeccion = (id: AjusteSeccionId): string => {
	return `/ajustes/${id}`;
}

/**
 * Filtra secciones por el buscador (título + claves, sin tildes).
 * @param q - Texto del buscador.
 * @returns Secciones que coinciden.
 */
/** Símbolo exportado `filtrarSecciones`. */
export const filtrarSecciones = (q: string): AjusteSeccion[] => {
	const n = normalizar(q.trim());
	if (!n) return AJUSTES_SECCIONES;
	return AJUSTES_SECCIONES.filter((s) => normalizar(`${s.titulo} ${s.keys}`).includes(n));
}

/**
 * Normaliza tildes y mayúsculas para el buscador.
 * @param s - Texto a normalizar.
 * @returns Texto sin tildes en minúsculas.
 */
/** Símbolo exportado `normalizar`. */
export const normalizar = (s: string): string => {
	return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

// ── apariencia.ts:  Preferencias de lectura cómoda (texto + densidad) de la cuenta ──
/** Tamaño de texto de las tarjetas (3 pasos). */
export type CardText = 'chico' | 'normal' | 'grande';

/** Densidad de las tarjetas del feed. */
export type CardDensity = 'comoda' | 'compacta';

/** Preferencia de lectura de la cuenta. */
export type Appearance = {
	text: CardText;
	density: CardDensity;
};

/** Defaults: lectura normal y cómoda. */
export const APPEARANCE_DEFAULT: Appearance = { text: 'normal', density: 'comoda' };

/** Claves de atributo por cuenta (PUT /me/atributos/:clave, ocultos). */
export const APPEARANCE_KEYS = {
	text: 'apariencia_texto',
	density: 'apariencia_densidad'
} as const;

const isText = (v: unknown): v is CardText =>
	v === 'chico' || v === 'normal' || v === 'grande';

const isDensity = (v: unknown): v is CardDensity => v === 'comoda' || v === 'compacta';

/** Normaliza valores crudos (atributo o localStorage) a una apariencia válida. */
export const normalizeAppearance = (text: unknown, density: unknown): Appearance => ({
	text: isText(text) ? text : APPEARANCE_DEFAULT.text,
	density: isDensity(density) ? density : APPEARANCE_DEFAULT.density
});

/**
 * Aplica la preferencia al documento y al respaldo local.
 * Si falla el DOM (SSR), no rompe: solo persiste en memoria.
 */
export const applyAppearance = (a: Appearance): void => {
	try {
		document.documentElement.dataset['text'] = a.text;
		document.documentElement.dataset['density'] = a.density;
		localStorage.setItem('posta-apariencia', JSON.stringify(a));
	} catch {
		// Sin DOM o sin storage: la vista usa los defaults.
	}
};

/** Lee el respaldo local (sin sesión o antes de cargar la cuenta). */
export const readLocalAppearance = (): Appearance => {
	try {
		const raw = localStorage.getItem('posta-apariencia');
		if (!raw) return { ...APPEARANCE_DEFAULT };
		const p = JSON.parse(raw) as Partial<Appearance>;
		return normalizeAppearance(p.text, p.density);
	} catch {
		return { ...APPEARANCE_DEFAULT };
	}
};

// ── push-client.ts:  Cliente Web Push del navegador (registro + suscripción). ──
/** Estado del push en este navegador. */
export type PushState = 'off' | 'on' | 'blocked' | 'unsupported';

/** Dice si el navegador sabe hacer push. */
export const pushSupported = (): boolean =>
	typeof navigator !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window;

/** Base64url → bytes (la clave VAPID que da el servidor). */
const keyToBytes = (b64u: string): Uint8Array => {
	const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/');
	const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
	const out = new Uint8Array(bin.length);
	for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
	return out;
};

/** Suscripción cruda del navegador (o null si no hay). */
const currentRaw = async (): Promise<PushSubscription | null> => {
	const reg = await navigator.serviceWorker.getRegistration('/sw.js');
	if (!reg) return null;
	return (await reg.pushManager.getSubscription()) as PushSubscription | null;
};

/**
 * Estado actual del push en este navegador.
 * @returns on/off/blocked/unsupported.
 */
/** Símbolo exportado `readPushState`. */
export const readPushState = async (): Promise<PushState> => {
	if (!pushSupported()) return 'unsupported';
	if (Notification.permission === 'denied') return 'blocked';
	const sub = await currentRaw();
	return sub ? 'on' : 'off';
};

/**
 * Activa el push en este navegador (registro + permiso + suscripción + guardado).
 * @returns Estado final.
 */
/** Símbolo exportado `enablePush`. */
export const enablePush = async (): Promise<PushState> => {
	if (!pushSupported()) return 'unsupported';
	const reg = await navigator.serviceWorker.register('/sw.js');
	const granted = await Notification.requestPermission();
	if (granted !== 'granted') return 'blocked';
	const { publicKey } = await http.get<{ publicKey: string | null }>(Rutas.PushKey.path());
	if (!publicKey) return 'off';
	const sub = (await reg.pushManager.subscribe({
		userVisibleOnly: true,
		applicationServerKey: keyToBytes(publicKey).buffer as ArrayBuffer
	})) as PushSubscription & { toJSON(): { endpoint: string; keys: { p256dh: string; auth: string } } };
	const json = sub.toJSON();
	if (!json.keys) throw new Error('Sin claves');
	const saved = await http.post<{ id: string | null }>(Rutas.SubscribePush.path(), {
		endpoint: json.endpoint,
		p256dh: json.keys.p256dh,
		auth: json.keys.auth
	});
	if (saved.id) try { localStorage.setItem('push-sub-id', saved.id); } catch { /* sin storage */ }
	return 'on';
};

/**
 * Desactiva el push en este navegador (borra en el servidor + desuscribe).
 * @returns Estado final.
 */
/** Símbolo exportado `disablePush`. */
export const disablePush = async (): Promise<PushState> => {
	const sub = await currentRaw();
	if (sub) {
		try {
			const saved = localStorage.getItem('push-sub-id');
			if (saved) {
				await http.del(Rutas.RemovePush.path({ id: saved }));
				localStorage.removeItem('push-sub-id');
			}
		} catch { /* igual se desuscribe local */ }
		await sub.unsubscribe();
	}
	return Notification.permission === 'denied' ? 'blocked' : 'off';
};


// ── routes:logica.ts (plegado: lógica de ruta en su feature) ──
// TYPE: Functional
// ROLE: Lógica pura del panel admin (sin Svelte ni fetch, testeable en node).
// RESPONSIBILITY: Paginación, filtros de cliente y navegación por teclado del panel.
// MAIN OPERATION: rangoMostrado, filtrarUsuariosLocal, moverIndice, pestanaDesdeParam, debeCargarPanel.

/** Pestañas del panel (AC): usuarios, reportes con conteo, auditoría. */
export type PestanaAdmin = 'usuarios' | 'reportes' | 'auditoria';

/** Filtros que el backend no soporta y se aplican en cliente sobre la página. */
export type FiltrosLocales = {
	tipo: '' | 'persona' | 'empresa';
	altaDesde: string;
	altaHasta: string;
};

/** Filtros locales del panel admin sin nada pedido. */
export const FILTROS_LOCALES_VACIOS: FiltrosLocales = { tipo: '', altaDesde: '', altaHasta: '' };

/** Fila mínima para filtrar en cliente (subconjunto de AdminUserRow). */
export type FilaFiltrable = {
	tipo_cuenta?: string;
	created_at: string;
};

/**
 * Texto del conteo (BI): "Mostrando 1–25" o "Mostrando 0" sin filas.
 * Sin total en el body de la API, el techo es offset + filas vistas.
 */
export const rangoMostrado = (offset: number, seen: number): string => {
	if (seen <= 0) return 'Mostrando 0';
	return `Mostrando ${offset + 1}–${offset + seen}`;
}

/** Propósito: aplica tipo de cuenta y rango de alta sobre la página cargada. */
export const filtrarUsuariosLocal = <T extends FilaFiltrable>(rows: T[], filters: FiltrosLocales): T[] => {
	return rows.filter((row) => {
		if (filters.tipo && (row.tipo_cuenta ?? '') !== filters.tipo) return false;
		const day = row.created_at.slice(0, 10);
		if (filters.altaDesde && day < filters.altaDesde) return false;
		if (filters.altaHasta && day > filters.altaHasta) return false;
		return true;
	});
}

/** Propósito: mueve el foco por teclado en la tabla, acotado a [0, total). */
export const moverIndice = (current: number, delta: 1 | -1, total: number): number => {
	if (total <= 0) return -1;
	return Math.min(total - 1, Math.max(0, current + delta));
}

/** Propósito: lee ?tab= de la URL; cualquier valor raro cae a usuarios. */
export const pestanaDesdeParam = (tab: string | null): PestanaAdmin => {
	if (tab === 'reportes' || tab === 'auditoria') return tab;
	return 'usuarios';
}

/** Propósito: solo el admin autenticado recibe el bundle del panel (carga diferida). */
export const debeCargarPanel = (isAuthenticated: boolean, role: string | null | undefined): boolean => {
	return isAuthenticated && role === 'admin';
}

/** Acciones de moderación sobre un reporte (CU-UI-29-01, flujo principal paso 3). */
export type AccionReporte = 'descartar' | 'ocultar' | 'restaurar' | 'advertir' | 'suspender' | 'baja';

const REPORT_LABELS: Record<AccionReporte, string> = {
	descartar: 'Descartar',
	ocultar: 'Ocultar contenido',
	restaurar: 'Restaurar',
	advertir: 'Advertir',
	suspender: 'Suspender',
	baja: 'Dar de baja'
};

/** Propósito: etiqueta visible de cada acción de moderación de reportes. */
export const labelAccionReporte = (action: AccionReporte): string => {
	return REPORT_LABELS[action];
}

/**
 * Propósito: texto del modal que muestra quién quedará registrado en la
 * auditoría (CA-UI-29-01: toda acción lo muestra).
 */
export const textoAuditoria = (actor: string): string => {
	return `Se registra en la auditoría como ${actor}.`;
}
