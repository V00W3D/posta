// TYPE: Functional
// ROLE: Arranque del backend: solo sirve la app ya armada.
// RESPONSIBILITY: Exponer fetch+websocket de Bun sin lógica de negocio.
// MAIN OPERATION: Bun.serve sirve createApp() en PORT.

import { createApp } from './app.ts';
import { websocket } from 'hono/bun';
import { env } from './env.ts';
import { schedule, startJobs } from './api/jobs/scheduler.ts';
import { TASKS_INFRA05 } from './api/jobs/tasks.ts';

for (const t of TASKS_INFRA05) schedule({ nombre: t.nombre, everyMs: t.everyMs, fn: t.fn });
if (process.env.JOBS_OFF !== '1') startJobs();

/** Entrada del servidor Bun: puerto, fetch de la app y websocket de eventos. */
export default {
	port: env.PORT,
	fetch: createApp().fetch,
	// Realtime WS (/eventos): Bun deriva el upgrade a Hono.
	websocket
};
