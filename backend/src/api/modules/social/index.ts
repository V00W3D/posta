// TYPE: Contract
// ROLE: API pública del módulo social para otros módulos.
// RESPONSIBILITY: Re-exporta lo propio del módulo, nunca de otro módulo.
// DEFINED: validación y edición de mensajes, notificaciones y vínculos de bloqueo/silencio.
export { blockedBetween, blockedWith, mutedIds } from './blocks.ts';
export { deleteOwn, editWithDeadline, validateBody } from './post-ops.ts';
export { notify, groupKey } from './notifications-svc.ts';
/** Prefijos cerrados de agrupación (puerta del módulo). */
export type { GroupPrefix } from './notifications-svc.ts';
