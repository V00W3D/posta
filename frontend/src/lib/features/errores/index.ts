// TYPE: Contract
// ROLE: API pública de la feature errores (única puerta entre features, RC-07).
// RESPONSIBILITY: Reexportar los símbolos que otras features pueden importar.
// DEFINED: FranjaSinConexion, classifyError.
export { default as FranjaSinConexion } from './FranjaSinConexion.svelte';
export { classifyError } from './clasificar';
