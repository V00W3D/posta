// TYPE: Functional
// ROLE: Barril de servicios social (compatibilidad de imports).
// RESPONSIBILITY: Re-exportar los servicios divididos; el código vive en
// resolve, post-ops, notifications-svc, ties, bonds-svc, blocks, network,
// follow-requests y direct. Ningún importador externo cambia.
// MAIN OPERATION: Ninguna; solo re-exports.

export * from './resolve.ts';
export * from './post-ops.ts';
export * from './notifications-svc.ts';
export * from './ties.ts';
export * from './bonds-svc.ts';
export * from './blocks.ts';
export * from './network.ts';
export * from './follow-requests.ts';
export * from './direct.ts';
