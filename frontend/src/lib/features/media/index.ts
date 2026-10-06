// TYPE: Contract
// ROLE: API pública de la feature media (única puerta entre features, RC-07).
// RESPONSIBILITY: Reexportar los símbolos que otras features pueden importar.
// DEFINED: displayablePhotoUrl, subirMedio, UploadPhoto, UploadFotos.
export { displayablePhotoUrl, subirMedio } from './api';
export { default as UploadPhoto } from './UploadPhoto.svelte';
export { default as UploadFotos, MAX_FOTOS } from './UploadFotos.svelte';
