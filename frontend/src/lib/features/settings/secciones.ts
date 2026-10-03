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
	claves: string;
	peligro?: boolean;
}

export const AJUSTES_SECCIONES: AjusteSeccion[] = [
	{ id: 'perfil', titulo: 'Perfil', claves: 'perfil foto bio nombres atributos datos mapa empresa' },
	{ id: 'seguridad', titulo: 'Seguridad', claves: 'seguridad contraseña clave email teléfono sesiones verificación verificar' },
	{ id: 'privacidad', titulo: 'Privacidad', claves: 'privacidad privada mensajes búsqueda foto bio postas visibilidad' },
	{ id: 'avisos', titulo: 'Avisos', claves: 'avisos notificaciones email app canales' },
	{ id: 'bloqueados', titulo: 'Bloqueados y silenciados', claves: 'bloqueados silenciados bloquear silenciar' },
	{ id: 'apariencia', titulo: 'Apariencia', claves: 'apariencia tema claro oscuro automático movimiento' },
	{ id: 'datos', titulo: 'Mis datos', claves: 'datos descargar exportar cuenta' },
	{ id: 'peligrosa', titulo: 'Zone peligrosa', claves: 'baja peligro eliminar cuenta sesiones', peligro: true }
];

export type AjusteSeccionId = AjusteSeccion['id'];

/** Ayuda contextual (CD 280px) por sección: 2 líneas + enlace. */
export const AYUDA_AJUSTES: Record<AjusteSeccionId, { titulo: string; texto: string; enlace: string; enlaceTexto: string }> = {
	perfil: { titulo: 'Tu perfil', texto: 'La foto y la bio se ven en tu caja del mapa. Los atributos visibles alimentan la búsqueda.', enlace: '/mapa', enlaceTexto: 'Ver mi caja' },
	seguridad: { titulo: 'Tu seguridad', texto: 'Si no reconocés una sesión, cerrala. Cambiar la clave cierra las demás sesiones.', enlace: '/sesiones', enlaceTexto: 'Ver sesiones' },
	privacidad: { titulo: '¿Cuenta privada?', texto: 'Con cuenta privada aprobás a cada seguidor. Nadie ve tus postas sin tu permiso.', enlace: '/bloqueados', enlaceTexto: 'Ver bloqueados' },
	avisos: { titulo: 'Tus avisos', texto: 'Elegí qué te avisa en la app y qué te llega por email. Podés silenciar un tipo.', enlace: '/notificaciones', enlaceTexto: 'Ver avisos' },
	bloqueados: { titulo: 'Bloqueos', texto: 'Una cuenta bloqueada no te escribe ni te avisa. Silenciar solo apaga sus avisos.', enlace: '/bloqueados', enlaceTexto: 'Gestionar lista' },
	apariencia: { titulo: 'Apariencia', texto: 'El tema se guarda en este dispositivo. Automático sigue tu sistema.', enlace: '/mapa', enlaceTexto: 'Probar en el mapa' },
	datos: { titulo: 'Tus datos', texto: 'Podés descargar todo lo tuyo antes de irte. La descarga llega por email.', enlace: '/cuenta', enlaceTexto: 'Ir a mi cuenta' },
	peligrosa: { titulo: 'Dar de baja', texto: 'Tu cuenta se apaga 30 días: si volvés a entrar, se restaura. Después se libera tu caja.', enlace: '/cuenta', enlaceTexto: 'Leer antes en mi cuenta' }
};

/** Versión visible en BI. Fuente única: package.json en build; acá el fallback. */
export const APP_VERSION = '0.1.0 — TFI';

/** Propósito: mueve el índice de sección con reborde (teclado ←/→). */
export const moverSeccion = (actual: number, delta: 1 | -1, total: number): number => {
	if (total <= 0) return -1;
	return (actual + delta + total) % total;
}

/** Propósito: decide si un visitante va a login con redirect a /ajustes. */
export const redirectLogin = (listo: boolean, autenticado: boolean, destino = '/ajustes'): string | null => {
	if (!listo) return null;
	return autenticado ? null : `/login?redirect=${destino}`;
}

/** Propósito: URL enlazable de cada sección (/ajustes o /ajustes/:id). */
export const urlSeccion = (id: AjusteSeccionId): string => {
	return id === 'perfil' ? '/ajustes' : `/ajustes/${id}`;
}

/** Propósito: filtra secciones por el buscador (título + claves, sin tildes). */
export const filtrarSecciones = (q: string): AjusteSeccion[] => {
	const n = normalizar(q.trim());
	if (!n) return AJUSTES_SECCIONES;
	return AJUSTES_SECCIONES.filter((s) => normalizar(`${s.titulo} ${s.claves}`).includes(n));
}

/** Propósito: normaliza tildes y mayúsculas para el buscador. */
export const normalizar = (s: string): string => {
	return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}
