// TYPE: Functional
// ROLE: Endpoints GET /world/plots* (city, summary, neighbours, suggestions).
// RESPONSIBILITY: Declaring each plots contract and answering via the city service.
// MAIN OPERATION: plots (+plotsSummary, plotNeighbours, mapSuggestions) are ready Hono apps.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { BUSQUEDA_LIMITS } from 'posta-shared';
import { usuarioOpcional } from '../../../modules/auth/guard.ts';
import { ciudad, ciudadPorRectangulo, resumenCiudad, sugerenciasPara, vecinasDe } from '../../../modules/world/service.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const PlotsQuery = v.object({
	x0: v.optional(v.pipe(v.string(), v.regex(/^-?\d+$/, 'x0 no es entero')), undefined),
	y0: v.optional(v.pipe(v.string(), v.regex(/^-?\d+$/, 'y0 no es entero')), undefined),
	x1: v.optional(v.pipe(v.string(), v.regex(/^-?\d+$/, 'x1 no es entero')), undefined),
	y1: v.optional(v.pipe(v.string(), v.regex(/^-?\d+$/, 'y1 no es entero')), undefined),
	q: v.optional(v.pipe(v.string(), v.maxLength(BUSQUEDA_LIMITS.q.max, 'q: hasta 80 caracteres')), undefined)
});

/** Shared city read: optional viewer, full city or rectangle (max 400 cells). */
const runPlots = async (raw: Record<string, string | undefined>, viewer: string | null): Promise<unknown> => {
	const texto = (raw['q'] ?? '').trim() || undefined;
	const dados = [raw['x0'], raw['y0'], raw['x1'], raw['y1']].filter((n) => n !== undefined);
	if (dados.length === 0) return ciudad(texto, viewer);
	if (dados.length !== 4)
		throw new HTTPException(400, { message: 'Datos inválidos: rectangulo: x0, y0, x1, y1 requeridos', cause: { field: 'rectangulo' } });
	const nums = [raw['x0'], raw['y0'], raw['x1'], raw['y1']].map((n) => Number(n));
	if (nums.some((n) => !Number.isInteger(n)))
		throw new HTTPException(400, { message: 'Datos inválidos: rectangulo: coordenadas enteras requeridas', cause: { field: 'rectangulo' } });
	return ciudadPorRectangulo(nums[0]!, nums[1]!, nums[2]!, nums[3]!, texto, viewer);
};

/**
 * The contract removes all doubt: public city, optional rectangle,
 * cached 30s like the legacy handler.
 */
export const PlotsContract = {
	path: '/world/plots',
	method: 'GET',
	summary: 'List the city plots (full or by rectangle).',
	tags: ['world'],
	guards: [],
	I: [{ from: 'query', schema: PlotsQuery }],
	O: v.array(v.unknown()),
	cache: 'public, max-age=30',
	outcomes: { 200: 'OK', 400: 'Datos inválidos' },
	examples: [{ title: 'ciudad', answers: [], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /world/plots.
 * Mount it with `app.route('/', plots)`.
 */
export const plots = defineEndpoint(PlotsContract, async (ctx, c) => {
	// Visor opcional: la ciudad es pública, el servicio filtra bloqueados si lo conoce.
	let viewer: string | null = null;
	try { viewer = (await usuarioOpcional(c))?.userId ?? null; } catch { viewer = null; }
	return runPlots(ctx.query as Record<string, string | undefined>, viewer);
});

/**
 * The contract removes all doubt: public summary (totals + envelope).
 */
export const PlotsSummaryContract = {
	path: '/world/plots/resumen',
	method: 'GET',
	summary: 'Summarize the city (totals and envelope).',
	tags: ['world'],
	guards: [],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'resumen', answers: { total_parcelas: 0 }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /world/plots/resumen.
 * Mount it with `app.route('/', plotsSummary)`.
 */
export const plotsSummary = defineEndpoint(PlotsSummaryContract, async () => resumenCiudad());

const NeighboursQuery = v.object({
	x: v.pipe(v.string(), v.regex(/^-?\d+$/, 'x no es entero')),
	y: v.pipe(v.string(), v.regex(/^-?\d+$/, 'y no es entero'))
});

/**
 * The contract removes all doubt: public neighbours (8 cells around x,y).
 */
export const PlotNeighboursContract = {
	path: '/world/plots/vecinas',
	method: 'GET',
	summary: 'List the 8 neighbour cells around x,y.',
	tags: ['world'],
	guards: [],
	I: [{ from: 'query', schema: NeighboursQuery }],
	O: v.array(v.unknown()),
	outcomes: { 200: 'OK', 400: 'Datos inválidos' },
	examples: [{ title: 'vecinas', answers: [], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /world/plots/vecinas.
 * Mount it with `app.route('/', plotNeighbours)`.
 */
export const plotNeighbours = defineEndpoint(PlotNeighboursContract, async (ctx, c) => {
	// Visor opcional: mismo esquema plots con PRIV-01 aplicado.
	let viewer: string | null = null;
	try { viewer = (await usuarioOpcional(c))?.userId ?? null; } catch { viewer = null; }
	return vecinasDe(Number(ctx.query['x']), Number(ctx.query['y']), viewer);
});

const SuggestionsQuery = v.object({
	q: v.optional(v.pipe(v.string(), v.maxLength(BUSQUEDA_LIMITS.q.max, 'q: hasta 80 caracteres')))
});

/**
 * The contract removes all doubt: public suggestions (grouped with q, legacy array without).
 */
export const MapSuggestionsContract = {
	path: '/mapa/sugerencias',
	method: 'GET',
	summary: 'Suggest map boxes (grouped with q, legacy without).',
	tags: ['world'],
	guards: [],
	I: [{ from: 'query', schema: SuggestionsQuery }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'sugerencias', answers: [], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /mapa/sugerencias.
 * Mount it with `app.route('/', mapSuggestions)`.
 */
export const mapSuggestions = defineEndpoint(MapSuggestionsContract, async (ctx, c) => {
	// Visor opcional: sin sesión las sugerencias quedan vacías.
	let viewer: string | null = null;
	try { viewer = (await usuarioOpcional(c))?.userId ?? null; } catch { viewer = null; }
	const q = String(ctx.query['q'] ?? '').trim();
	if (q) {
		const { sugerenciasMapa } = await import('../../../modules/world/sugerencias.ts');
		return sugerenciasMapa(q, viewer);
	}
	return sugerenciasPara(viewer);
});
