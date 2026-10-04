// TYPE: Contract
// ROLE: API pública de la feature media (única puerta entre features, RC-07).
// RESPONSIBILITY: Reexportar los símbolos que otras features pueden importar.
// DEFINED: urlFotoMostrable, SubirFoto.
export { urlFotoMostrable } from './api';
export { default as SubirFoto } from './SubirFoto.svelte';
