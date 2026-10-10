// TYPE: Contract
// ROLE: API pública de la feature errores (única puerta entre features, RC-07).
// RESPONSIBILITY: Reexportar los símbolos que otras features pueden importar.
// DEFINED: FranjaSinConexion, ResourceUnavailable, classifyError.
export { default as FranjaSinConexion } from './FranjaSinConexion.svelte';
export { default as ResourceUnavailable } from './ResourceUnavailable.svelte';
export { classifyError } from './logic';
