// TYPE: Functional
// ROLE: Endpoint GET /privacidad (public legal doc).
// RESPONSIBILITY: Re-exportar el contrato y la app de la fábrica con el spec de privacidad.
// MAIN OPERATION: Ninguna; todo lo arma makeLegalDoc.

import { makeLegalDoc } from './make-legal-doc.ts';

const { Contract: GetPrivacyContract, app: getPrivacy } = makeLegalDoc({
	slug: 'privacidad',
	path: '/privacidad',
	summary: 'Serve the versioned privacy policy.',
	sample: 'privacy doc',
	sampleText: 'Política de privacidad'
});

export { GetPrivacyContract, getPrivacy };
