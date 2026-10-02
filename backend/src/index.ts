// TYPE: Functional
// ROLE: Arranque del backend: solo sirve la app ya armada.
// RESPONSIBILITY: Exponer fetch+websocket de Bun sin lógica de negocio.
// MAIN OPERATION: Bun.serve sirve createApp() en PORT.

import { createApp } from './config/http.ts';
import { websocket } from 'hono/bun';
import { env } from './config/env.ts';
import { programar, iniciarJobs } from './modules/jobs/planificador.ts';
import { TAREAS_INFRA05 } from './modules/jobs/tareas.ts';

for (const t of TAREAS_INFRA05) programar({ nombre: t.nombre, cadaMs: t.cadaMs, fn: t.fn });
if (process.env.JOBS_OFF !== '1') iniciarJobs();

export default {
	port: env.PORT,
	fetch: createApp().fetch,
	// Realtime WS (/eventos): Bun deriva el upgrade a Hono.
	websocket
};
