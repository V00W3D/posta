// TYPE: Functional
// ROLE: Endpoint GET /normas (public legal doc).
// RESPONSIBILITY: Declaring its own contract (route, no guards, codes,
// messages, examples) and serving the versioned community rules.
// MAIN OPERATION: getRules is a ready Hono app answering the contract.

import * as v from 'valibot';
import { LEGAL_NOTICE, LEGAL_VERSION, LEGAL_EFFECTIVE_DATE, legalDoc } from '../../../api/modules/legales/content.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/** A versioned legal document as returned by the GET. */
const LegalDocOutput = v.object({
	version: v.string(),
	vigencia: v.string(),
	aviso: v.string(),
	titulo: v.string(),
	cuerpo: v.string()
});

/**
 * The contract removes all doubt: public (no guards at all), nothing enters
 * (empty I), answers the versioned doc, only 200 is possible.
 */
export const GetRulesContract = {
	path: '/normas',
	method: 'GET',
	summary: 'Serve the versioned community rules.',
	tags: ['legales'],
	guards: [],
	I: [],
	O: LegalDocOutput,
	cache: 'public, max-age=300',
	outcomes: { 200: 'OK' },
	examples: [
		{
			title: 'community rules doc',
			answers: {
				version: '1.0.0',
				vigencia: '2026-09-29',
				aviso: 'provisorio',
				titulo: 'Normas de la comunidad',
				cuerpo: '...'
			},
			code: 200
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering GET /normas.
 * Mount it with `app.route('/', getRules)`.
 */
export const getRules = defineEndpoint(GetRulesContract, async () => {
	// Contenido versionado único: la única fuente de verdad del texto legal.
	const doc = legalDoc('normas')!;
	return {
		version: LEGAL_VERSION,
		vigencia: LEGAL_EFFECTIVE_DATE,
		aviso: LEGAL_NOTICE,
		titulo: doc.titulo,
		cuerpo: doc.cuerpo
	};
});
