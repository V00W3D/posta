// TYPE: Functional
// ROLE: Endpoint DELETE /posts/:id/reaccion/:emoji (removes a reaction).
// RESPONSIBILITY: Re-exportar el contrato y la app de la fábrica con el servicio de posta.
// MAIN OPERATION: Ninguna; todo lo arma makeUnreact.

import { unreact } from './post-react.ts';
import { makeUnreact } from './make-unreact.ts';

const { Contract: UnreactPostContract, app: unreactPost } = makeUnreact({
	path: '/postas/:id/reaccion/:emoji',
	summary: 'Remove an emoji reaction.',
	remove: unreact
});

export { UnreactPostContract, unreactPost };
