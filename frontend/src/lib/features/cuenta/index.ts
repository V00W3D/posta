// TYPE: Contract
// ROLE: API pública de la feature auth (única puerta entre features, RC-07).
// RESPONSIBILITY: Reexportar los símbolos que otras features pueden importar.
// DEFINED: authApi, sessionsApi, twoFactorApi, tipos SessionActive y RegisterInput.
export { authApi, sessionsApi, accountApi, twoFactorApi, pareoApi, datosApi, verifyApi } from './api';
export { createSessions } from './state.svelte';
/** Tipos públicos de auth. */
export type { SessionActive, RegisterInput, FichaCuenta, ParcheCuenta } from './api';
