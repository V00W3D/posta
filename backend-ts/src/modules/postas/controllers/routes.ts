// TYPE: Functional
// ROLE: Composición de endpoints de postas: monta los 15 sub-routers sin lógica propia.
// RESPONSIBILITY: Componer listar/ver/crear/editar/posicion/resolver/reservar/borrar/mensajes×2/encuentro/catálogos×4.
// MAIN OPERATION: postasRoutes monta las 15 rutas (el vivo queda en tablero.ts).

import { Hono } from "hono";
import { listarRoute } from "./listar.ts";
import { verRoute } from "./ver.ts";
import { crearRoute } from "./crear.ts";
import { editarRoute } from "./editar.ts";
import { posicionRoute } from "./posicion.ts";
import { resolverRoute } from "./resolver.ts";
import { reservarRoute } from "./reservar.ts";
import { borrarRoute } from "./borrar.ts";
import { mensajesListarRoute } from "./mensajes-listar.ts";
import { mensajesCrearRoute } from "./mensajes-crear.ts";
import { encuentroRoute } from "./encuentro.ts";
import { categoriasRoute } from "./categorias.ts";
import { plantillaRoute } from "./plantilla.ts";
import { zonasRoute } from "./zonas.ts";
import { zonaVerificarRoute } from "./zona-verificar.ts";

export function postasRoutes(): Hono {
  const app = new Hono();
  app.route("/", listarRoute());
  app.route("/", verRoute());
  app.route("/", crearRoute());
  app.route("/", editarRoute());
  app.route("/", posicionRoute());
  app.route("/", resolverRoute());
  app.route("/", reservarRoute());
  app.route("/", borrarRoute());
  app.route("/", mensajesListarRoute());
  app.route("/", mensajesCrearRoute());
  app.route("/", encuentroRoute());
  app.route("/", categoriasRoute());
  app.route("/", plantillaRoute());
  app.route("/", zonasRoute());
  app.route("/", zonaVerificarRoute());
  return app;
}
