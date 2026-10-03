// TYPE: Functional
// ROLE: Lógica pura de la pantalla /mapa (UI-06): URL, segmentos y sugerencias.
// RESPONSIBILITY: Parsear y construir ?x&y&z&q&caja y filtrar por segmento.
// MAIN OPERATION: parsearVistaCompleta / construirQueryCompleta / filtrarPorSegmento

import type { Parcela } from '$lib/features/world/api';
import { ATTRIBUTE_LIMITS, SEARCH_LIMITS, ACCOUNT_LIMITS } from 'posta-shared';

export type Segmento = 'todo' | 'personas' | 'grupos' | 'postas';

export type VistaCompleta = {
	x: number | null;
	y: number | null;
	z: number | null;
	q: string | null;
	attr: string | null;
	caja: string | null;
	u: string | null;
	g: string | null;
};

const NAME_RE = new RegExp(`^[a-zA-Z0-9_.-]{${ACCOUNT_LIMITS.username.min},${ACCOUNT_LIMITS.username.max}}$`);

const isValidName = (value: string | null): string | null => {
	if (!value) return null;
	const t = value.trim();
	return NAME_RE.test(t) ? t : null;
}

const ATTR_RE = /^[a-zA-Z0-9_.:-]{1,61}$/;

const isValidNumber = (value: string | null, max: number): number | null => {
	if (value === null || value === undefined || value === '') return null;
	const n = Number(value);
	return Number.isFinite(n) && Math.abs(n) <= max ? n : null;
}

// Propósito: leer ?x&y&z&q&attr&caja(&u&g legado) sin romper ante basura.
// Qué falla si: un valor inválido se acepta. Efecto: null en ese campo.
export const parsearVistaCompleta = (
	search: URLSearchParams | Record<string, string | null | undefined>
): VistaCompleta => {
	const read = (k: string): string | null => {
		if (typeof (search as URLSearchParams).get === 'function') {
			const v = (search as URLSearchParams).get(k);
			return v === null ? null : v;
		}
		return ((search as Record<string, string | null | undefined>)[k] ?? null) as string | null;
	};
	const rawQuery = read('q');
	const q = rawQuery && rawQuery.trim() ? rawQuery.trim().slice(0, SEARCH_LIMITS.q.max) : null;
	const rawAttr = read('attr');
	const attr =
		rawAttr && ATTR_RE.test(rawAttr.trim()) ? rawAttr.trim().slice(0, 61) : null;
	void ATTRIBUTE_LIMITS;
	const caja = isValidName(read('caja')) ?? isValidName(read('u')) ?? isValidName(read('g'));
	return {
		x: isValidNumber(read('x'), 100000),
		y: isValidNumber(read('y'), 100000),
		z: isValidNumber(read('z'), 10),
		q,
		attr,
		caja,
		u: isValidName(read('u')),
		g: isValidName(read('g'))
	};
}

// Propósito: construir la query compartible de la vista actual.
// Qué falla si: incluye basura. Efecto: query mínima con lo válido.
export const construirQueryCompleta = (view: {
	x?: number | null;
	y?: number | null;
	z?: number | null;
	q?: string | null;
	attr?: string | null;
	caja?: string | null;
}): string => {
	const params = new URLSearchParams();
	if (typeof view.x === 'number' && Number.isFinite(view.x)) params.set('x', String(Math.round(view.x)));
	if (typeof view.y === 'number' && Number.isFinite(view.y)) params.set('y', String(Math.round(view.y)));
	if (typeof view.z === 'number' && Number.isFinite(view.z) && view.z > 0)
		params.set('z', String(Math.round(view.z * 10) / 10));
	if (view.q && view.q.trim()) params.set('q', view.q.trim().slice(0, SEARCH_LIMITS.q.max));
	if (view.attr && ATTR_RE.test(view.attr.trim())) params.set('attr', view.attr.trim());
	if (isValidName(view.caja ?? null)) params.set('caja', (view.caja as string).trim());
	const s = params.toString();
	return s ? `?${s}` : '';
}

// Propósito: decidir si el cambio de URL empuja historial (selección) o lo reemplaza (movimiento).
// Qué falla si: un movimiento empuja. Efecto: Atrás se llena de pasos del mapa.
export const tipoActualizacionUrl = (isSelection: boolean): 'push' | 'replace' => {
	return isSelection ? 'push' : 'replace';
}

// Propósito: filtrar parcelas por segmento Todo/Personas/Grupos/Postas.
// Qué falla si: el tipo viene ausente. Efecto: se trata como usuario.
export const filtrarPorSegmento = (plots: Parcela[], segment: Segmento): Parcela[] => {
	if (segment === 'todo') return plots;
	if (segment === 'grupos') return plots.filter((plot) => plot.tipo === 'grupo');
	if (segment === 'personas')
		return plots.filter((plot) => plot.tipo !== 'grupo' && plot.tipo_cuenta !== 'empresa');
	return plots.filter(
		(plot) => plot.tipo !== 'grupo' && (plot.tipo_cuenta === 'empresa' || (plot.n_postas ?? 0) > 0)
	);
}

export type SugerenciaPersona = {
	username: string;
	nombre: string | null;
	foto_url: string | null;
	tipo: string | null;
};

export type SugerenciaPosta = {
	ocupante: string;
	titulo: string;
};

// Propósito: armar los bloques Personas/Grupos y Postas de sugerencias.
// Qué falla si: el texto es vacío. Efecto: listas vacías.
export const agruparSugerencias = (
	text: string,
	plots: Parcela[],
	topPosts: Array<{ ocupante: string; titulo: string }>,
	limit = 5
): { personas: SugerenciaPersona[]; postas: SugerenciaPosta[] } => {
	const query = text.trim().toLowerCase();
	if (!query) return { personas: [], postas: [] };
	const people = plots
		.filter(
			(plot) =>
				plot.username.toLowerCase().includes(query) ||
				(plot.nombre ?? '').toLowerCase().includes(query) ||
				(plot.bio ?? '').toLowerCase().includes(query)
		)
		.slice(0, limit)
		.map((plot) => ({ username: plot.username, nombre: plot.nombre ?? null, foto_url: plot.foto_url ?? null, tipo: plot.tipo ?? null }));
	const postas = topPosts
		.filter((entry) => entry.titulo.toLowerCase().includes(query))
		.slice(0, limit);
	return { personas: people, postas };
}

// Propósito: LocateFixed solo con sesión y cubo propio fuera de pantalla (CU-UI-11-05).
// Qué falla si: se muestra sin sesión. Efecto: visible=false.
export const cuboFueraDeVista = (plot: { x: number; y: number } | null, rect: { x0: number; y0: number; x1: number; y1: number } | null): boolean => {
	if (!plot || !rect) return true;
	return plot.x < rect.x0 || plot.x > rect.x1 || plot.y < rect.y0 || plot.y > rect.y1;
}

// Propósito: decidir si se muestra Ir a mi cubo.
// Qué falla si: visitante lo ve. Efecto: false sin sesión.
export const mostrarMiCubo = (isAuthenticated: boolean, plot: { x: number; y: number } | null, rect: { x0: number; y0: number; x1: number; y1: number } | null): boolean => {
	if (!isAuthenticated || !plot) return false;
	if (!rect) return true;
	return cuboFueraDeVista(plot, rect);
}
