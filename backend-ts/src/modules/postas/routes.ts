// TYPE: Functional
// ROLE: Mapa de rutas de postas: método+path → handler, sin lógica propia.
// RESPONSIBILITY: Declarar las 15 rutas de postas (incluye el vivo).
// MAIN OPERATION: postasRoutes monta listar/ver/crear/editar/posicion/resolver/borrar/mensajes×2/encuentro/catálogos×4/vivo.

import { Hono } from "hono";
import { listarHandler } from "./controllers/listar.ts";
import { verHandler } from "./controllers/ver.ts";
import { crearHandler } from "./controllers/crear.ts";
import { editarHandler } from "./controllers/editar.ts";
import { posicionHandler } from "./controllers/posicion.ts";
import { resolverHandler } from "./controllers/resolver.ts";
import { borrarHandler } from "./controllers/borrar.ts";
import { mensajesListarHandler } from "./controllers/mensajes-listar.ts";
import { mensajesCrearHandler } from "./controllers/mensajes-crear.ts";
import { encuentroHandler } from "./controllers/encuentro.ts";
import { categoriasHandler } from "./controllers/categorias.ts";
import { plantillaHandler } from "./controllers/plantilla.ts";
import { zonasHandler } from "./controllers/zonas.ts";
import { zonaVerificarHandler } from "./controllers/zona-verificar.ts";
import { manejarVivo } from "./controllers/vivo.ts";

export function postasRoutes(): Hono {
  const app = new Hono();
  app.get("/postas", listarHandler);
  app.get("/postas/:id", verHandler);
  app.post("/postas", crearHandler);
  app.patch("/postas/:id", editarHandler);
  app.patch("/postas/:id/posicion", posicionHandler);
  app.patch("/postas/:id/resolver", resolverHandler);
  app.delete("/postas/:id", borrarHandler);
  app.get("/postas/:id/mensajes", mensajesListarHandler);
  app.post("/postas/:id/mensajes", mensajesCrearHandler);
  app.post("/postas/:id/encuentro", encuentroHandler);
  app.get("/categorias", categoriasHandler);
  app.get("/plantillas/:categoria", plantillaHandler);
  app.get("/zonas", zonasHandler);
  app.get("/zona/verificar", zonaVerificarHandler);
  app.get("/tablero/vivo", manejarVivo());
  return app;
}
