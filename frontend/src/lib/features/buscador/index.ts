// TYPE: Contract
// ROLE: API pública de la feature buscador (única puerta entre features, RC-07).
// RESPONSIBILITY: Reexportar los símbolos que otras features pueden importar.
// DEFINED: sugerencias de mapa y cuentas.
export { aplanarSugerencias, pedirSugerencias, urlAplicarSugerencia } from './sugerencias';
export type { SugerenciasQ } from './sugerencias';
