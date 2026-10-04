// TYPE: Contract
// ROLE: API pública de la feature world (única puerta entre features, RC-07).
// RESPONSIBILITY: Reexportar los símbolos que otras features pueden importar.
// DEFINED: worldApi, carasCubo, tintaCubo, EditProfile, MyData, AttributeList.
export { worldApi } from './api';
export { carasCubo, tintaCubo } from './cubo';
export { default as EditProfile } from './EditProfile.svelte';
export { default as MyData } from './MyData.svelte';
export { default as AttributeList } from './AttributeList.svelte';
