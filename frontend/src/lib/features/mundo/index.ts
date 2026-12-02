// TYPE: Contract
// ROLE: API pública de la feature world (única puerta entre features, RC-07).
// RESPONSIBILITY: Reexportar los símbolos que otras features pueden importar.
// DEFINED: worldApi, EditProfile, MyData, AttributeList, AuthorCard.
export { worldApi } from './api';
export { default as EditProfile } from './EditProfile.svelte';
export { default as MyData } from './MyData.svelte';
export { default as AttributeList } from './AttributeList.svelte';
export { default as AuthorCard } from './AuthorCard.svelte';
