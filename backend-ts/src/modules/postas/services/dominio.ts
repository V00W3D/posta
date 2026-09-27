// TYPE: Functional
// ROLE: Compositor de las ayudas de postas (re-exporta lector y compartidos).
// RESPONSIBILITY: Preservar los imports de store, crear-controller y tests sin lógica propia.
// MAIN OPERATION: No aplica (solo re-exports de lector.ts y _compartido.ts).

export { leerMensaje, type Deteccion } from "./lector.ts";
export {
  contiene, decidirZona, type Boundary,
  normalizarEstilo, estiloDefault,
  claveIdempotente, idemBuscar, idemGuardar, _resetIdem,
} from "./_compartido.ts";
