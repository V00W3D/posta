// TYPE: Functional
// ROLE: Endpoint DELETE /mensajes/:id/reaccion/:emoji (removes a comment reaction).
// RESPONSIBILITY: Re-exportar el contrato y la app de la fábrica con el servicio de mensaje.
// MAIN OPERATION: Ninguna; todo lo arma makeUnreact.

import { unreactMessage } from './message-react.ts';
import { makeUnreact } from './make-unreact.ts';

const { Contract: UnreactMessageContract, app: unreactMessageEndpoint } = makeUnreact({
	path: '/mensajes/:id/reaccion/:emoji',
	summary: 'Remove an emoji reaction from a comment.',
	remove: unreactMessage
});

export { UnreactMessageContract, unreactMessageEndpoint };
