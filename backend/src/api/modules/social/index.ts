// TYPE: Contract
// ROLE: API pública del módulo social para otros módulos.
// RESPONSIBILITY: Re-exporta lo propio del módulo, nunca de otro módulo.
// DEFINED: validación y edición de mensajes, notificaciones y vínculos de bloqueo/silencio.
export {
	blockedBetween,
	blockedWith,
	deleteOwn,
	editWithDeadline,
	mutedIds,
	notify,
	validateBody,
} from './common.ts';
