// TYPE: Contract
// ROLE: API pública de la feature auth (única puerta entre features, RC-07).
// RESPONSIBILITY: Reexportar los símbolos que otras features pueden importar.
// DEFINED: authApi, sessionsApi, twoFactorApi, tipos SessionActive y RegisterInput.
export { authApi, sessionsApi, accountApi, twoFactorApi } from './api';
export { createSessions } from './sessions-state.svelte';
/** Tipos públicos de auth. */
export type { SessionActive, RegisterInput } from './api';
