// TYPE: Contract
// ROLE: API pública de la feature auth (única puerta entre features, RC-07).
// RESPONSIBILITY: Reexportar los símbolos que otras features pueden importar.
// DEFINED: authApi, sessionsApi, tipos SessionActive y RegisterInput.
export { authApi, sessionsApi, accountApi } from './api';
export { createSessions } from './sessions-state.svelte';
/** Tipos públicos de auth. */
export type { SessionActive, RegisterInput } from './api';
