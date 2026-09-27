// TYPE: Functional
// ROLE: Compositor de los services de postas (re-exporta un archivo por endpoint).
// RESPONSIBILITY: Preservar los imports existentes sin lógica propia.
// MAIN OPERATION: No aplica (solo re-exports de listar/detalle/crear/editar/posicion/resolver/reservar/borrar/mensajes/categorias/plantilla/zona).

export { listarPostas } from "./listar.ts";
export { verPosta } from "./detalle.ts";
export { publicarPosta } from "./crear.ts";
export { editarPosta } from "./editar.ts";
export { moverPosta } from "./posicion.ts";
export { resolverPosta } from "./resolver.ts";
export { reservarPosta } from "./reservar.ts";
export { borrarPosta } from "./borrar.ts";
export { listarMensajes, crearMensaje, fijarEncuentro } from "./mensajes.ts";
export { listarCategorias } from "./categorias.ts";
export { verPlantilla } from "./plantilla.ts";
export { listarZonas, verificarZona, type ZonaVerificada } from "./zona.ts";
export { esUuid } from "./store.ts";
