// TYPE: Functional
// ROLE: Enlaces directos del mapa (/mapa?u=&g=&x=&y=&q=).
// RESPONSIBILITY: Parsear y construir los parámetros de vista del mapa.
// MAIN OPERATION: parsearVistaMapa / construirQueryVista

import { BUSQUEDA_LIMITS, CUENTA_LIMITS } from 'posta-shared';

/** Vista pedida por URL: caja de usuario, de grupo, coordenada o búsqueda. */
export type VistaMapa = {
	u: string | null;
	g: string | null;
	x: number | null;
	y: number | null;
	q: string | null;
}

const NOMBRE_RE = new RegExp(`^[a-zA-Z0-9_.-]{${CUENTA_LIMITS.username.min},${CUENTA_LIMITS.username.max}}$`);

const nombreValido = (v: string | null): string | null => {
	if (!v) return null;
	const t = v.trim();
	return NOMBRE_RE.test(t) ? t : null;
}

const numeroValido = (v: string | null): number | null => {
	if (v === null || v === undefined || v === '') return null;
	const n = Number(v);
	return Number.isFinite(n) && Math.abs(n) <= 100000 ? n : null;
}

// Propósito: leer ?u=&g=&x=&y=&q= sin romper ante basura.
// Qué falla si: un valor inválido se acepta. Efecto: null en ese campo.
export const parsearVistaMapa = (search: URLSearchParams | Record<string, string | null | undefined>): VistaMapa => {
	const leer = (k: string): string | null => {
		if (typeof (search as URLSearchParams).get === 'function') {
			const v = (search as URLSearchParams).get(k);
			return v === null ? null : v;
		}
		const v = (search as Record<string, string | null | undefined>)[k];
		return v ?? null;
	};
	const qCruda = leer('q');
	const q = qCruda && qCruda.trim() ? qCruda.trim().slice(0, BUSQUEDA_LIMITS.q.max) : null;
	return {
		u: nombreValido(leer('u')),
		g: nombreValido(leer('g')),
		x: numeroValido(leer('x')),
		y: numeroValido(leer('y')),
		q
	};
}

// Propósito: construir la query a sincronizar en la URL (sin historial).
// Qué falla si: incluye basura. Efecto: query mínima con lo válido.
export const construirQueryVista = (v: {
	u?: string | null;
	g?: string | null;
	x?: number | null;
	y?: number | null;
	q?: string | null;
}): string => {
	const p = new URLSearchParams();
	if (nombreValido(v.u ?? null)) p.set('u', (v.u as string).trim());
	if (nombreValido(v.g ?? null)) p.set('g', (v.g as string).trim());
	if (typeof v.x === 'number' && Number.isFinite(v.x)) p.set('x', String(Math.round(v.x)));
	if (typeof v.y === 'number' && Number.isFinite(v.y)) p.set('y', String(Math.round(v.y)));
	if (v.q && v.q.trim()) p.set('q', v.q.trim().slice(0, BUSQUEDA_LIMITS.q.max));
	const s = p.toString();
	return s ? `?${s}` : '';
}
