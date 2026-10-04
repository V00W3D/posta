// TYPE: Contract
// ROLE: API pública de la feature auth (única puerta entre features, RC-07).
// RESPONSIBILITY: Reexportar los símbolos que otras features pueden importar.
// DEFINED: authApi, sesionesApi, tipos SesionActiva y RegisterInput.
export { authApi, sesionesApi } from './api';
export type { SesionActiva, RegisterInput } from './api';
