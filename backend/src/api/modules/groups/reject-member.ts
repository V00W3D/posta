// TYPE: Functional
// ROLE: Endpoint POST /groups/:slug/rechazar (reject request or invite).
// RESPONSIBILITY: Re-exportar el contrato y la app de la fábrica con rechazar.
// MAIN OPERATION: Ninguna; todo lo arma makeMemberDecision.

import { rejectGroupMember } from './group-membership.ts';
import { makeMemberDecision } from './make-member-decision.ts';

const { Contract: RejectMemberContract, app: rejectMember } = makeMemberDecision({
	path: '/grupos/:slug/rechazar',
	summary: 'Reject a join request or invitation.',
	exampleTitle: 'rechaza propia',
	decide: rejectGroupMember
});

export { RejectMemberContract, rejectMember };
