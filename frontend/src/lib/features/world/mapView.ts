// TYPE: Functional
// ROLE: Enlaces directos del mapa (/mapa?u=&g=&x=&y=&q=).
// RESPONSIBILITY: Parsear y construir los parámetros de vista del mapa.
// MAIN OPERATION: parsearVistaMapa / construirQueryVista

import { SEARCH_LIMITS, ACCOUNT_LIMITS } from 'posta-shared';

/** Vista pedida por URL: caja de usuario, de grupo, coordenada o búsqueda. */
export type VistaMapa = {
	u: string | null;
	g: string | null;
	x: number | null;
	y: number | null;
	q: string | null;
}

const NOMBRE_RE = new RegExp(`^[a-zA-Z0-9_.-]{${ACCOUNT_LIMITS.username.min},${ACCOUNT_LIMITS.username.max}}$`);

const nameValido = (v: string | null): string | null => {
	if (!v) return null;
	const t = v.trim();
	return NOMBRE_RE.test(t) ? t : null;
}

const numeroValido = (v: string | null): number | null => {
	if (v === null || v === undefined || v === '') return null;
	const n = Number(v);
	return Number.isFinite(n) && Math.abs(n) <= 100000 ? n : null;
}

/**
 * Lee ?u=&g=&x=&y=&q= sin romper ante valores basura (devuelve null en ese campo).
 * @param search Parámetros de la URL o mapa de claves.
 * @returns Vista de mapa normalizada.
 */
/** Símbolo exportado `parsearVistaMapa`. */
export const parsearVistaMapa = (search: URLSearchParams | Record<string, string | null | undefined>): VistaMapa => {
	const read = (k: string): string | null => {
		if (typeof (search as URLSearchParams).get === 'function') {
			const v = (search as URLSearchParams).get(k);
			return v === null ? null : v;
		}
		const v = (search as Record<string, string | null | undefined>)[k];
		return v ?? null;
	};
	const qCruda = read('q');
	const q = qCruda && qCruda.trim() ? qCruda.trim().slice(0, SEARCH_LIMITS.q.max) : null;
	return {
		u: nameValido(read('u')),
		g: nameValido(read('g')),
		x: numeroValido(read('x')),
		y: numeroValido(read('y')),
		q
	};
}

/**
 * Construye la query mínima a sincronizar en la URL (sin historial), solo con valores válidos.
 * @param v Vista parcial (usuario, grupo, coords, búsqueda).
 * @returns Query tipo "?u=…&x=…" o cadena vacía.
 */
/** Símbolo exportado `construirQueryVista`. */
export const construirQueryVista = (v: {
	u?: string | null;
	g?: string | null;
	x?: number | null;
	y?: number | null;
	q?: string | null;
}): string => {
	const p = new URLSearchParams();
	if (nameValido(v.u ?? null)) p.set('u', (v.u as string).trim());
	if (nameValido(v.g ?? null)) p.set('g', (v.g as string).trim());
	if (typeof v.x === 'number' && Number.isFinite(v.x)) p.set('x', String(Math.round(v.x)));
	if (typeof v.y === 'number' && Number.isFinite(v.y)) p.set('y', String(Math.round(v.y)));
	if (v.q && v.q.trim()) p.set('q', v.q.trim().slice(0, SEARCH_LIMITS.q.max));
	const s = p.toString();
	return s ? `?${s}` : '';
}
