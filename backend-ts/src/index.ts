// TYPE: Functional
// ROLE: Arranque del backend-ts: solo sirve la app ya armada.
// RESPONSIBILITY: Exponer fetch+websocket de Bun sin lógica de negocio.
// MAIN OPERATION: Bun.serve sirve createApp() en BIND_ADDR.

import { createApp, websocket } from './app.ts';
import { loadConfig } from './config/index.ts';

const cfg = loadConfig();

export default {
	port: cfg.port,
	fetch: createApp().fetch,
	websocket
};
