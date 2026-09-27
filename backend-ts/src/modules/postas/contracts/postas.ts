// TYPE: Contract
// ROLE: Compositor de los contratos de postas (re-exporta un archivo por endpoint).
// RESPONSIBILITY: Preservar los imports existentes sin schemas propios.
// DEFINED: Re-exports de crear/editar/posicion/mensajes/zona.

export { CrearPostaInput } from "./crear.ts";
export { EditarPostaInput } from "./editar.ts";
export { PosicionInput } from "./posicion.ts";
export { CrearMensajeInput, EncuentroInput } from "./mensajes.ts";
export { ZonaQuery } from "./zona.ts";
