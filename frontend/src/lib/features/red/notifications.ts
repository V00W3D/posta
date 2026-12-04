/**
 * @module avisos-grupos
 * @description Agrupación y filtrado de avisos (UI-19): pestañas
 *              Todos/Sin leer y grupos Hoy/Ayer/Esta semana/Antes.
 *              Puro y testeable; la página solo renderiza.
 */

import type { Notificacion } from '$lib/features/red/api';

/** Pestaña de avisos: todos o solo sin leer. */
export type Pestana = 'todos' | 'sin-leer';
/** Grupo temporal de un aviso según su fecha. */
export type Group = 'Hoy' | 'Ayer' | 'Esta semana' | 'Antes';

/** Filtra según la pestaña activa (UI-19: solo Todos y Sin leer). */
export const filtrarAvisos = (items: Notificacion[], pestana: Pestana): Notificacion[] => {
	if (pestana === 'sin-leer') return items.filter((n) => !n.leida);
	return items;
}

/** Grupo temporal de un aviso según su fecha. */
export const groupOf = (iso: string, ahora: number = Date.now()): Group => {
	const t = new Date(iso).getTime();
	if (isNaN(t)) return 'Antes';
	const d = new Date(t);
	const a = new Date(ahora);
	const dia = (x: Date): string => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
	if (dia(d) === dia(a)) return 'Hoy';
	const ayer = new Date(a);
	ayer.setDate(a.getDate() - 1);
	if (dia(d) === dia(ayer)) return 'Ayer';
	if (ahora - t < 7 * 24 * 3600 * 1000) return 'Esta semana';
	return 'Antes';
}

/** Agrupa manteniendo el orden Hoy/Ayer/Semana/Antes. */
export const agruparAvisos = (items: Notificacion[], ahora: number = Date.now()): { group: Group; items: Notificacion[] }[] => {
	const orden: Group[] = ['Hoy', 'Ayer', 'Esta semana', 'Antes'];
	const mapa = new Map<Group, Notificacion[]>();
	for (const n of items) {
		const g = groupOf(n.created_at, ahora);
		if (!mapa.has(g)) mapa.set(g, []);
		mapa.get(g)!.push(n);
	}
	return orden.filter((g) => mapa.has(g)).map((g) => ({ group: g, items: mapa.get(g)! }));
}

/** Destino del aviso al tocarlo. */
export const destinoAviso = (n: Notificacion): string => {
	if (n.objeto_tipo === 'posta' && n.objeto_id) return `/inicio?post=${n.objeto_id}`;
	if (n.objeto_tipo === 'grupo' && n.objeto_id) return `/grupo/${n.objeto_id}`;
	if (n.objeto_tipo === 'conversacion' && n.objeto_id) return `/mensajes?conv=${n.objeto_id}`;
	// Solicitud de seguimiento: se decide en /solicitudes (Aceptar/Rechazar reales).
	if (n.tipo === 'solicitud_seguimiento') return '/solicitudes';
	// Resto de vínculos: van al perfil del actor, donde está el botón
	// para seguir de vuelta o gestionar.
	if (n.actor) return `/persona/${n.actor}`;
	return '/inicio';
}

/** Icono lucide por tipo de aviso. */
export const iconFor = (type: string): string => {
	switch (type) {
		case 'seguidor_nuevo':
		case 'solicitud_seguimiento':
		case 'solicitud_aceptada':
			return 'user-plus';
		case 'adhesion':
			return 'hand-heart';
		case 'mensaje_posta':
		case 'mensaje_directo':
			return 'message-circle';
		case 'resuelta':
			return 'badge-check';
		case 'invitacion_grupo':
		case 'solicitud_grupo':
			return 'users';
		case 'amistad':
		case 'mejor':
		case 'pareja':
			return 'heart';
		case 'moderacion':
			return 'shield-alert';
		default:
			return 'bell';
	}
}
