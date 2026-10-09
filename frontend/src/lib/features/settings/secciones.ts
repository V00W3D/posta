// TYPE: Contract
// ROLE: Secciones y reglas de navegación de /ajustes
// RESPONSIBILITY: Catálogo único de secciones de ajustes y su movimiento por teclado
// DEFINED: AJUSTES_SECCIONES, moverSeccion, redirectLogin, urlSeccion, filtrarSecciones, AYUDA_AJUSTES, APP_VERSION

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
	perfil: { titulo: 'Tu perfil', texto: 'La foto y la bio se ven en tu perfil. Tus datos visibles ayudan a que te encuentren en la búsqueda.', enlace: '/cuenta', enlaceTexto: 'Ver mi perfil' },
	seguridad: { titulo: 'Tu seguridad', texto: 'Si no reconocés una sesión, cerrala. Cambiar la contraseña cierra las demás sesiones.', enlace: '/sesiones', enlaceTexto: 'Ver sesiones' },
	privacidad: { titulo: '¿Cuenta privada?', texto: 'Con cuenta privada aprobás a cada seguidor. Nadie ve tus publicaciones sin tu permiso.', enlace: '/ajustes/bloqueados', enlaceTexto: 'Ver bloqueados' },
	avisos: { titulo: 'Tus avisos', texto: 'Elegí qué te avisa en la app. Podés silenciar un tipo.', enlace: '/notificaciones', enlaceTexto: 'Ver avisos' },
	bloqueados: { titulo: 'Bloqueos', texto: 'Una cuenta bloqueada no te escribe ni te avisa. Silenciar solo apaga sus avisos.', enlace: '/ajustes/privacidad', enlaceTexto: 'Ver privacidad' },
	apariencia: { titulo: 'Apariencia', texto: 'El tema se guarda en este dispositivo. Automático sigue tu sistema.', enlace: '/feed', enlaceTexto: 'Probar en el feed' },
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
	return autenticado ? null : `/login?redirect=${destino}`;
}

/**
 * URL enlazable de cada sección (/ajustes o /ajustes/:id).
 * @param id - Id de la sección.
 * @returns URL de la sección.
 */
/** Símbolo exportado `urlSeccion`. */
export const urlSeccion = (id: AjusteSeccionId): string => {
	return id === 'perfil' ? '/ajustes' : `/ajustes/${id}`;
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
