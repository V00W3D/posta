// TYPE: Functional
// ROLE: Lógica pura de la pantalla /mapa (UI-06): URL, segmentos y sugerencias.
// RESPONSIBILITY: Parsear y construir ?x&y&z&q&caja y filtrar por segmento.
// MAIN OPERATION: parsearVistaCompleta / construirQueryCompleta / filtrarPorSegmento

import type { Parcela } from '$lib/features/world/api';
import { ATRIBUTO_LIMITS, BUSQUEDA_LIMITS, CUENTA_LIMITS } from 'posta-shared';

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

const NOMBRE_RE = new RegExp(`^[a-zA-Z0-9_.-]{${CUENTA_LIMITS.username.min},${CUENTA_LIMITS.username.max}}$`);

const nombreValido = (v: string | null): string | null => {
	if (!v) return null;
	const t = v.trim();
	return NOMBRE_RE.test(t) ? t : null;
}

const ATTR_RE = /^[a-zA-Z0-9_.:-]{1,61}$/;

const numeroValido = (v: string | null, max: number): number | null => {
	if (v === null || v === undefined || v === '') return null;
	const n = Number(v);
	return Number.isFinite(n) && Math.abs(n) <= max ? n : null;
}

// Propósito: leer ?x&y&z&q&attr&caja(&u&g legado) sin romper ante basura.
// Qué falla si: un valor inválido se acepta. Efecto: null en ese campo.
export const parsearVistaCompleta = (
	search: URLSearchParams | Record<string, string | null | undefined>
): VistaCompleta => {
	const leer = (k: string): string | null => {
		if (typeof (search as URLSearchParams).get === 'function') {
			const v = (search as URLSearchParams).get(k);
			return v === null ? null : v;
		}
		return ((search as Record<string, string | null | undefined>)[k] ?? null) as string | null;
	};
	const qCruda = leer('q');
	const q = qCruda && qCruda.trim() ? qCruda.trim().slice(0, BUSQUEDA_LIMITS.q.max) : null;
	const attrCruda = leer('attr');
	const attr =
		attrCruda && ATTR_RE.test(attrCruda.trim()) ? attrCruda.trim().slice(0, 61) : null;
	void ATRIBUTO_LIMITS;
	const caja = nombreValido(leer('caja')) ?? nombreValido(leer('u')) ?? nombreValido(leer('g'));
	return {
		x: numeroValido(leer('x'), 100000),
		y: numeroValido(leer('y'), 100000),
		z: numeroValido(leer('z'), 10),
		q,
		attr,
		caja,
		u: nombreValido(leer('u')),
		g: nombreValido(leer('g'))
	};
}

// Propósito: construir la query compartible de la vista actual.
// Qué falla si: incluye basura. Efecto: query mínima con lo válido.
export const construirQueryCompleta = (v: {
	x?: number | null;
	y?: number | null;
	z?: number | null;
	q?: string | null;
	attr?: string | null;
	caja?: string | null;
}): string => {
	const p = new URLSearchParams();
	if (typeof v.x === 'number' && Number.isFinite(v.x)) p.set('x', String(Math.round(v.x)));
	if (typeof v.y === 'number' && Number.isFinite(v.y)) p.set('y', String(Math.round(v.y)));
	if (typeof v.z === 'number' && Number.isFinite(v.z) && v.z > 0)
		p.set('z', String(Math.round(v.z * 10) / 10));
	if (v.q && v.q.trim()) p.set('q', v.q.trim().slice(0, BUSQUEDA_LIMITS.q.max));
	if (v.attr && ATTR_RE.test(v.attr.trim())) p.set('attr', v.attr.trim());
	if (nombreValido(v.caja ?? null)) p.set('caja', (v.caja as string).trim());
	const s = p.toString();
	return s ? `?${s}` : '';
}

// Propósito: decidir si el cambio de URL empuja historial (selección) o lo reemplaza (movimiento).
// Qué falla si: un movimiento empuja. Efecto: Atrás se llena de pasos del mapa.
export const tipoActualizacionUrl = (esSeleccion: boolean): 'push' | 'replace' => {
	return esSeleccion ? 'push' : 'replace';
}

// Propósito: filtrar parcelas por segmento Todo/Personas/Grupos/Postas.
// Qué falla si: el tipo viene ausente. Efecto: se trata como usuario.
export const filtrarPorSegmento = (parcelas: Parcela[], segmento: Segmento): Parcela[] => {
	if (segmento === 'todo') return parcelas;
	if (segmento === 'grupos') return parcelas.filter((p) => p.tipo === 'grupo');
	if (segmento === 'personas')
		return parcelas.filter((p) => p.tipo !== 'grupo' && p.tipo_cuenta !== 'empresa');
	return parcelas.filter(
		(p) => p.tipo !== 'grupo' && (p.tipo_cuenta === 'empresa' || (p.n_postas ?? 0) > 0)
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
	texto: string,
	parcelas: Parcela[],
	topPostas: Array<{ ocupante: string; titulo: string }>,
	limite = 5
): { personas: SugerenciaPersona[]; postas: SugerenciaPosta[] } => {
	const q = texto.trim().toLowerCase();
	if (!q) return { personas: [], postas: [] };
	const personas = parcelas
		.filter(
			(p) =>
				p.username.toLowerCase().includes(q) ||
				(p.nombre ?? '').toLowerCase().includes(q) ||
				(p.bio ?? '').toLowerCase().includes(q)
		)
		.slice(0, limite)
		.map((p) => ({ username: p.username, nombre: p.nombre ?? null, foto_url: p.foto_url ?? null, tipo: p.tipo ?? null }));
	const postas = topPostas
		.filter((t) => t.titulo.toLowerCase().includes(q))
		.slice(0, limite);
	return { personas, postas };
}

// Propósito: LocateFixed solo con sesión y cubo propio fuera de pantalla (CU-UI-11-05).
// Qué falla si: se muestra sin sesión. Efecto: visible=false.
export const cuboFueraDeVista = (plot: { x: number; y: number } | null, rect: { x0: number; y0: number; x1: number; y1: number } | null): boolean => {
	if (!plot || !rect) return true;
	return plot.x < rect.x0 || plot.x > rect.x1 || plot.y < rect.y0 || plot.y > rect.y1;
}

// Propósito: decidir si se muestra Ir a mi cubo.
// Qué falla si: visitante lo ve. Efecto: false sin sesión.
export const mostrarMiCubo = (autenticado: boolean, plot: { x: number; y: number } | null, rect: { x0: number; y0: number; x1: number; y1: number } | null): boolean => {
	if (!autenticado || !plot) return false;
	if (!rect) return true;
	return cuboFueraDeVista(plot, rect);
}
