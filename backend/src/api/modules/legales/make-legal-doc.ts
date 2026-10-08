// TYPE: Functional
// ROLE: Fábrica de docs legales públicos (privacidad, términos, reglas).
// RESPONSIBILITY: Declarar una vez el contrato de doc versionado; cada doc
// aporta slug, ruta y textos. Los módulos finos re-exportan sus nombres.
// MAIN OPERATION: makeLegalDoc arma Contract + app Hono servida de content.ts.

import * as v from 'valibot';
import { LEGAL_NOTICE, LEGAL_VERSION, LEGAL_EFFECTIVE_DATE, legalDoc } from './content.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/** Un documento legal versionado según el GET. */
const LegalDocOutput = v.object({
	version: v.string(),
	vigencia: v.string(),
	aviso: v.string(),
	titulo: v.string(),
	cuerpo: v.string()
});

type LegalDocSpec = {
	slug: 'privacidad' | 'terminos' | 'normas';
	path: string;
	summary: string;
	sample: string;
	sampleText: string;
};

/** Arma contrato + app de un doc legal público (spec: slug, ruta, textos). */
export const makeLegalDoc = (spec: LegalDocSpec): { Contract: Contract; app: ReturnType<typeof defineEndpoint> } => {
	const Contract: Contract = {
		path: spec.path,
		method: 'GET',
		summary: spec.summary,
		tags: ['legales'],
		guards: [],
		I: [],
		O: LegalDocOutput,
		cache: 'public, max-age=300',
		outcomes: { 200: 'OK' },
		examples: [
			{
				title: spec.sample,
				answers: {
					version: '1.0.0',
					vigencia: '2026-09-29',
					aviso: 'provisorio',
					titulo: spec.sampleText,
					cuerpo: '...'
				},
				code: 200
			}
		]
	};
	const app = defineEndpoint(Contract, async () => {
		// Contenido versionado único: la única fuente de verdad del texto legal.
		const doc = legalDoc(spec.slug)!;
		return {
			version: LEGAL_VERSION,
			vigencia: LEGAL_EFFECTIVE_DATE,
			aviso: LEGAL_NOTICE,
			titulo: doc.titulo,
			cuerpo: doc.cuerpo
		};
	});
	return { Contract, app };
};
