// TYPE: Contract
// ROLE: API pública de la feature settings (única puerta entre features, RC-07).
// RESPONSIBILITY: Reexportar las reglas puras que otras features pueden usar.
// DEFINED: puedeCerrarSesion, bajaConfirmada.
export { puedeCerrarSesion, bajaConfirmada } from './seguridad';
