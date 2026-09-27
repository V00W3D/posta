// TYPE: Functional
// ROLE: Arranque del backend-ts: solo sirve la app ya armada.
// RESPONSIBILITY: Exponer fetch+websocket de Bun sin lógica de negocio.
// MAIN OPERATION: Bun.serve sirve createApp() en PORT.

import { createApp } from './config/http.ts';
import { env } from './config/env.ts';

export default {
	port: env.PORT,
	fetch: createApp().fetch,
};
