// TYPE: Functional
// ROLE: Endpoint POST /groups/:slug/aceptar (accept request or invite).
// RESPONSIBILITY: Re-exportar el contrato y la app de la fábrica con aceptar.
// MAIN OPERATION: Ninguna; todo lo arma makeMemberDecision.

import { acceptGroupMember } from './group-membership.ts';
import { makeMemberDecision } from './make-member-decision.ts';

const { Contract: AcceptMemberContract, app: acceptMember } = makeMemberDecision({
	path: '/grupos/:slug/aceptar',
	summary: 'Accept a join request or invitation.',
	exampleTitle: 'acepta propia',
	decide: acceptGroupMember
});

export { AcceptMemberContract, acceptMember };
