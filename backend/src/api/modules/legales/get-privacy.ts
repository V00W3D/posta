// TYPE: Functional
// ROLE: Endpoint GET /privacidad (public legal doc).
// RESPONSIBILITY: Declaring its own contract (route, no guards, codes,
// messages, examples) and serving the versioned privacy doc.
// MAIN OPERATION: getPrivacy is a ready Hono app answering the contract.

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
export const GetPrivacyContract = {
	path: '/privacidad',
	method: 'GET',
	summary: 'Serve the versioned privacy policy.',
	tags: ['legales'],
	guards: [],
	I: [],
	O: LegalDocOutput,
	cache: 'public, max-age=300',
	outcomes: { 200: 'OK' },
	examples: [
		{
			title: 'privacy doc',
			answers: {
				version: '1.0.0',
				vigencia: '2026-09-29',
				aviso: 'provisorio',
				titulo: 'Política de privacidad',
				cuerpo: '...'
			},
			code: 200
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering GET /privacidad.
 * Mount it with `app.route('/', getPrivacy)`.
 */
export const getPrivacy = defineEndpoint(GetPrivacyContract, async () => {
	// Contenido versionado único: la única fuente de verdad del texto legal.
	const doc = legalDoc('privacidad')!;
	return {
		version: LEGAL_VERSION,
		vigencia: LEGAL_EFFECTIVE_DATE,
		aviso: LEGAL_NOTICE,
		titulo: doc.titulo,
		cuerpo: doc.cuerpo
	};
});
