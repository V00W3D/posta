// TYPE: Functional
// ROLE: Arranque del backend-ts en el puerto 8081 con la app completa.
// RESPONSIBILITY: Servir createApp (salud, dominios, WS) con el websocket de Bun.
// MAIN OPERATION: Bun.serve expone fetch+websocket en BIND_ADDR.

import { createApp, websocket } from "./app.ts";
import { loadConfig } from "./config/index.ts";

const cfg = loadConfig();

export default {
  port: cfg.port,
  fetch: createApp().fetch,
  websocket,
};
