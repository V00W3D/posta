/**
 * @module mensajes-chat
 * @description Lógica pura del hilo y la bandeja (UI-13): filtro por texto,
 *              separación Chats/Solicitudes, agrupación por día y recibo Visto.
 *              Sin DOM ni fetch: testeable en node.
 */

import type { Conversacion, MensajeDirecto } from './api';
import { MESSAGE_LIMITS } from 'posta-shared';

/** Límite del cuerpo (único en MESSAGE_LIMITS): 1–1000; el contador avisa desde 800. */
export const MENSAJE_MAX = MESSAGE_LIMITS.cuerpo.max;
export const MENSAJE_AVISO = 800;

export type Pestana = 'chats' | 'solicitudes';

/** Propósito: la bandeja filtra por nombre o último mensaje y separa solicitudes. */
export const filtrarBandeja = (items: Conversacion[], texto: string, pestana: Pestana): Conversacion[] => {
	const q = texto.trim().toLowerCase();
	return items.filter((c) => {
		if (pestana === 'solicitudes' ? !c.solicitud : c.solicitud) return false;
		if (!q) return true;
		const nombre = c.con?.username.toLowerCase() ?? '';
		const ultimo = c.ultimo_mensaje?.cuerpo.toLowerCase() ?? '';
		return nombre.includes(q) || ultimo.includes(q);
	});
}

/** Etiqueta del separador de día: Hoy / Ayer / fecha corta es-AR. */
export const etiquetaDia = (iso: string, ahora: number = Date.now()): string => {
	const d = new Date(iso);
	const hoy = new Date(ahora);
	const inicioHoy = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime();
	const inicioAyer = inicioHoy - 86_400_000;
	const t = d.getTime();
	if (t >= inicioHoy) return 'Hoy';
	if (t >= inicioAyer) return 'Ayer';
	return d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });
}

const claveDia = (iso: string): string => {
	const d = new Date(iso);
	return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/** Propósito: agrupa mensajes por día calendario manteniendo el orden. */
export const agruparPorDia = (msgs: MensajeDirecto[]): { dia: string; items: MensajeDirecto[] }[] => {
	const grupos: { dia: string; items: MensajeDirecto[] }[] = [];
	for (const m of msgs) {
		const ultimo = grupos[grupos.length - 1];
		if (ultimo && claveDia(ultimo.items[0]?.created_at ?? '') === claveDia(m.created_at)) {
			ultimo.items.push(m);
		} else {
			grupos.push({ dia: m.created_at, items: [m] });
		}
	}
	return grupos;
}

/**
 * Propósito: "Visto" bajo el último propio solo si el otro escribió después
 * (única señal de lectura que expone la API: su actividad posterior).
 * Si falla (sin mensajes), no se muestra nada.
 */
export const vistoUltimoPropio = (msgs: MensajeDirecto[], miId: string): boolean => {
	if (!msgs.length) return false;
	let ultimoPropio = -1;
	for (let i = 0; i < msgs.length; i++) {
		if (msgs[i]?.author_id === miId) ultimoPropio = i;
	}
	if (ultimoPropio < 0) return false;
	return msgs.slice(ultimoPropio + 1).some((m) => m.author_id !== miId);
}

/** Hora corta es-AR para burbuja y fila (HH:MM). */
export const horaCorta = (iso: string): string => {
	return new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
}

/**
 * Propósito: decide si el hilo baja solo al llegar un mensaje nuevo.
 * Si la persona lee viejos (lejos del fondo), el scroll queda quieto (UI-21).
 */
export const debeBajarAlRecibir = (cercaDelFondo: boolean): boolean => {
	return cercaDelFondo;
}

/** Propósito: anuncio de cada mensaje con autor y hora (UI-21, aria-label). */
export const etiquetaMensaje = (mio: boolean, otro: string, hora: string, cuerpo: string): string => {
	return `${mio ? 'Vos' : otro}, ${hora}: ${cuerpo}`;
}

/**
 * Propósito: total de no leídos de la bandeja (suma de `no_leidos` por fila,
 * tal cual lo devuelve GET /mensajes). La fila muestra ese mismo valor en el
 * círculo `brand`; si falla (sin filas), el total es 0.
 */
export const totalNoLeidos = (items: Conversacion[]): number => {
	return items.reduce((acc, c) => acc + (c.no_leidos > 0 ? c.no_leidos : 0), 0);
}
