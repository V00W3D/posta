// TYPE: Functional
// ROLE: Endpoint GET /zona/verificar (checks a point against the zones).
// RESPONSIBILITY: Declaring its own contract and verifying via the service.
// MAIN OPERATION: verifyZone is a ready Hono app answering the contract.

import * as v from 'valibot';
import { safeParse as safeParseZona } from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { ZonaQuery } from '../../../modules/postas/contracts/zona.ts';
import { verificarZona } from '../../../modules/postas/services/zona.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: public (no guards), lat/lng travel as
 * strings in the query and the range rule lives in ZonaQuery (400 with field).
 */
export const VerifyZoneContract = {
	path: '/zona/verificar',
	method: 'GET',
	summary: 'Verify a point against the published zones.',
	tags: ['catalogs'],
	guards: [],
	I: [{ from: 'query', schema: v.object({ lat: v.string(), lng: v.string() }) }],
	O: v.unknown(),
	outcomes: { 200: 'OK', 400: 'Datos inválidos' },
	examples: [
		{
			title: 'downtown point',
			answers: { dentro: true },
			code: 200
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering GET /zona/verificar.
 * Mount it with `app.route('/', verifyZone)`.
 */
export const verifyZone = defineEndpoint(VerifyZoneContract, async (ctx) => {
	// Presence validated by the contract; range validated here with field detail.
	const r = safeParseZona(ZonaQuery, { lat: Number(ctx.query['lat']), lng: Number(ctx.query['lng']) });
	if (!r.success) {
		throw new HTTPException(400, {
			message:
				'Datos inválidos: ' +
				r.issues
					.map(
						(i) =>
							`${(i.path ?? []).map((p) => String((p as { key?: unknown }).key ?? '')).filter(Boolean).join('.') || 'query'}: ${i.message}`
					)
					.join('; ')
		});
	}
	return verificarZona(r.output.lat, r.output.lng);
});
