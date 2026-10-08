// TYPE: Functional
// ROLE: Endpoint GET /normas (public legal doc).
// RESPONSIBILITY: Re-exportar el contrato y la app de la fábrica con el spec de normas.
// MAIN OPERATION: Ninguna; todo lo arma makeLegalDoc.

import { makeLegalDoc } from './make-legal-doc.ts';

const { Contract: GetRulesContract, app: getRules } = makeLegalDoc({
	slug: 'normas',
	path: '/normas',
	summary: 'Serve the versioned community rules.',
	sample: 'community rules doc',
	sampleText: 'Normas de la comunidad'
});

export { GetRulesContract, getRules };
