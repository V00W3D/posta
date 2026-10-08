// TYPE: Functional
// ROLE: Endpoints POST + DELETE /usuarios/:username/{amistad,mejor,pareja}.
// RESPONSIBILITY: Declaring the bond contracts and asking/breaking via the service.
// MAIN OPERATION: askBondApp (+ dropBondApp) are ready Hono apps.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { UsernameSchema } from '../../../contracts/index.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { requestBond, dropBond, type BondKind } from './bonds-svc.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const BondParams = v.object({ username: UsernameSchema });

const KINDS: Array<{ kind: BondKind; asked: string }> = [
	{ kind: 'amistad', asked: 'pendiente' },
	{ kind: 'mejor', asked: 'pendiente' },
	{ kind: 'pareja', asked: 'pendiente' }
];

/**
 * Contract factory: session write with follow quota, answers 200 with the tie.
 * @param kind Bond kind (amistad, mejor or pareja).
 * @returns POST contract for that bond.
 */
/** Símbolo exportado `bondAskContract`. */
export const bondAskContract = (kind: BondKind): Contract => ({
	path: `/usuarios/:username/${kind}`,
	method: 'POST',
	summary: `Ask a user for ${kind} (mutual handshake).`,
	tags: ['social'],
	guards: [enforceOrigin, requireSession, limit('seguir')],
	I: [{ from: 'params', schema: BondParams }],
	O: v.unknown(),
	outcomes: { 200: 'OK', 400: 'Datos inválidos', 401: 'Sin sesión', 404: 'No encontrado', 429: 'Cupo agotado' },
	examples: [{ title: 'pedido', answers: { [kind]: 'pendiente' }, code: 200 }]
});

/**
 * Contract factory: session write, deletes both directions, answers 200.
 * @param kind Bond kind (amistad, mejor or pareja).
 * @returns DELETE contract for that bond.
 */
/** Símbolo exportado `bondDropContract`. */
export const bondDropContract = (kind: BondKind): Contract => ({
	path: `/usuarios/:username/${kind}`,
	method: 'DELETE',
	summary: `Break ${kind} (both directions).`,
	tags: ['social'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: BondParams }],
	O: v.unknown(),
	outcomes: { 200: 'OK', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'ruptura', answers: { [kind]: 'nada' }, code: 200 }]
});

/**
 * Ready Hono apps answering POST /usuarios/:username/{amistad,mejor,pareja}.
 * Mount each with `app.route('/', app)`.
 */
/** Símbolo exportado `askBondApp`. */
export const askBondApp = (kind: BondKind) =>
	defineEndpoint(bondAskContract(kind), async (ctx) => {
		// Session guard ran before: without a caller this line never executes.
		if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
		return requestBond(kind, ctx.user.userId, String(ctx.params['username']));
	});

/**
 * Ready Hono apps answering DELETE /usuarios/:username/{amistad,mejor,pareja}.
 * Mount each with `app.route('/', app)`.
 */
/** Símbolo exportado `dropBondApp`. */
export const dropBondApp = (kind: BondKind) =>
	defineEndpoint(bondDropContract(kind), async (ctx) => {
		// Session guard ran before: without a caller this line never executes.
		if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
		return dropBond(kind, ctx.user.userId, String(ctx.params['username']));
	});

/** Bond kinds served (kept in sync with KINDS above). */
export const BOND_APPS = KINDS.map(({ kind }) => ({
	ask: { contract: bondAskContract(kind), app: askBondApp(kind) },
	drop: { contract: bondDropContract(kind), app: dropBondApp(kind) }
}));
