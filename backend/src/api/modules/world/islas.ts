// TYPE: Functional
// ROLE: Endpoint GET /islas (islas por cuenta en rectángulo, sin auth).
// RESPONSIBILITY: Declarar su contrato y responder con usuarios+grupos con isla.
// MAIN OPERATION: islas is a ready Hono app answering the contract.

import * as v from 'valibot';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { orm } from '../../../db.ts';
import { groups, users } from '../../../schema.ts';
import { and, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';

const IslasQuery = v.object({
	x0: v.pipe(v.string(), v.regex(/^-?\d+(\.\d+)?$/, 'x0 no es número')),
	y0: v.pipe(v.string(), v.regex(/^-?\d+(\.\d+)?$/, 'y0 no es número')),
	x1: v.pipe(v.string(), v.regex(/^-?\d+(\.\d+)?$/, 'x1 no es número')),
	y1: v.pipe(v.string(), v.regex(/^-?\d+(\.\d+)?$/, 'y1 no es número'))
});

/**
 * El contrato no deja dudas: rectángulo obligatorio, área máx 400 celdas, sin auth.
 */
export const IslasContract = {
	path: '/islas',
	method: 'GET',
	summary: 'Listar las islas por cuenta en un rectángulo (máx 400 celdas).',
	tags: ['world'],
	guards: [],
	I: [{ from: 'query', schema: IslasQuery }],
	O: v.array(v.unknown()),
	cache: 'public, max-age=30',
	outcomes: { 200: 'OK', 400: 'Datos inválidos' },
	examples: [{ title: 'islas', answers: [], code: 200 }]
} satisfies Contract;

// Propósito: islas de cuentas (usuarios vivos + grupos vigentes) en el
// rectángulo; área > 400 es 400. Decide el orden y el formato mínimo.
// Si falla, el GET responde 400 sin persistir nada (solo lee).
/**
 * Islas por cuenta en un rectángulo (normaliza orden; área mayor a 400 → 400).
 * @param raw Query cruda con x0/y0/x1/y1.
 * @returns Lista [{kind, username|slug, isla_x, isla_y}].
 * @throws HTTPException 400 si el área supera 400 celdas.
 */
/** Símbolo exportado `islasEnRectangulo`. */
export const islasEnRectangulo = async (
	raw: Record<string, string | undefined>
): Promise<unknown> => {
	const nums = [raw['x0'], raw['y0'], raw['x1'], raw['y1']].map((n) => Number(n));
	if (nums.some((n) => !Number.isFinite(n)))
		throw new HTTPException(400, { message: 'Datos inválidos: rectangulo: coordenadas numéricas requeridas', cause: { field: 'rectangulo' } });
	const f = { x0: Math.min(nums[0]!, nums[2]!), y0: Math.min(nums[1]!, nums[3]!), x1: Math.max(nums[0]!, nums[2]!), y1: Math.max(nums[1]!, nums[3]!) };
	const area = (f.x1 - f.x0 + 1) * (f.y1 - f.y0 + 1);
	if (area > 400)
		throw new HTTPException(400, { message: 'Datos inválidos: rectangulo: área mayor a 400 celdas', cause: { field: 'rectangulo' } });
	const db = orm();
	const us = await db
		.select({ username: users.username, islaX: users.islaX, islaY: users.islaY })
		.from(users)
		.where(
			and(
				sql`${users.islaX} BETWEEN ${f.x0} AND ${f.x1}`,
				sql`${users.islaY} BETWEEN ${f.y0} AND ${f.y1}`,
				sql`${users.islaX} IS NOT NULL`,
				sql`${users.deleted} = false`
			)
		)
		.orderBy(users.islaY, users.islaX);
	const gs = await db
		.select({ slug: groups.slug, islaX: groups.islaX, islaY: groups.islaY })
		.from(groups)
		.where(
			and(
				sql`${groups.islaX} BETWEEN ${f.x0} AND ${f.x1}`,
				sql`${groups.islaY} BETWEEN ${f.y0} AND ${f.y1}`,
				sql`${groups.islaX} IS NOT NULL`,
				sql`${groups.deleted} = false`
			)
		)
		.orderBy(groups.islaY, groups.islaX);
	const out = [
		...us.map((r) => ({ kind: 'usuario' as const, username: r.username, isla_x: Number(r.islaX), isla_y: Number(r.islaY) })),
		...gs.map((r) => ({ kind: 'grupo' as const, slug: r.slug, isla_x: Number(r.islaX), isla_y: Number(r.islaY) }))
	];
	out.sort((a, b) => a.isla_y - b.isla_y || a.isla_x - b.isla_x);
	return out;
}

/**
 * Ready Hono app answering GET /islas.
 * Mount it with `app.route('/', islas)`.
 */
export const islas = defineEndpoint(IslasContract, async (ctx) => {
	return islasEnRectangulo(ctx.query as Record<string, string | undefined>);
});
