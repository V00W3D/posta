// TYPE: Contract
// ROLE: API pública de la feature world (única puerta entre features, RC-07).
// RESPONSIBILITY: Reexportar los símbolos que otras features pueden importar.
export { worldApi } from './api';
export { default as MyData } from './MyData.svelte';
export { default as AttributeList } from './AttributeList.svelte';
export { default as AuthorCard } from './AuthorCard.svelte';
