// TYPE: Functional
// ROLE: Endpoint GET /terminos (public legal doc).
// RESPONSIBILITY: Re-exportar el contrato y la app de la fábrica con el spec de términos.
// MAIN OPERATION: Ninguna; todo lo arma makeLegalDoc.

import { makeLegalDoc } from './make-legal-doc.ts';

const { Contract: GetTermsContract, app: getTerms } = makeLegalDoc({
	slug: 'terminos',
	path: '/terminos',
	summary: 'Serve the versioned terms of use.',
	sample: 'terms doc',
	sampleText: 'Términos de uso'
});

export { GetTermsContract, getTerms };
