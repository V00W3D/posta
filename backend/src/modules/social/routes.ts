// TYPE: Functional
// ROLE: Rutas de vínculos seguir/cercano: método+path → middlewares+handler.
// RESPONSIBILITY: Declarar seguir/dejar/estado/cercano con sesión y política seguir.
// MAIN OPERATION: socialRoutes monta POST+DELETE seguir, GET vinculo y POST+DELETE cercano.

import { Hono } from 'hono';
import { UsernameSchema } from 'posta-shared';
import * as v from 'valibot';
import { handler } from '../../utils/handlers.ts';
import { exigirOrigen, requerirSesion, usuarioDe, usuarioOpcional } from '../auth/guard.ts';
import { limitar } from '../auth/services/limites.ts';
import { desvincular, estadoDe, vincular } from './vinculos.ts';

const UsernameParam = v.object({ username: UsernameSchema });

// POST /usuarios/:username/seguir: idempotente (201 nuevo lo decide el estado previo).
const seguirHandler = handler({
	params: UsernameParam,
	handler: async (c, { params }) => {
		const me = usuarioDe(c);
		const antes = await estadoDe(me.userId, params.username);
		const r = await vincular(me.userId, params.username, 'sigue');
		return c.json(r, antes.estado === 'sigue' ? 200 : 201);
	}
});

// DELETE /usuarios/:username/seguir: idempotente, siempre 204.
const dejarHandler = handler({
	params: UsernameParam,
	handler: async (c, { params }) => {
		await desvincular(usuarioDe(c).userId, params.username, 'sigue');
		return c.body(null, 204);
	}
});

// GET /usuarios/:username/vinculo: público; con sesión trae el estado propio.
const estadoHandler = handler({
	params: UsernameParam,
	handler: async (c, { params }) => {
		let origen: string | null = null;
		try {
			origen = (await usuarioOpcional(c))?.userId ?? null;
		} catch {
			origen = null;
		}
		return c.json(await estadoDe(origen, params.username), 200);
	}
});

const cercanoHandler = handler({
	params: UsernameParam,
	handler: async (c, { params }) => {
		return c.json(await vincular(usuarioDe(c).userId, params.username, 'cercano'), 200);
	}
});

const quitarCercanoHandler = handler({
	params: UsernameParam,
	handler: async (c, { params }) => {
		await desvincular(usuarioDe(c).userId, params.username, 'cercano');
		return c.body(null, 204);
	}
});

export function socialRoutes(): Hono {
	const app = new Hono();
	app.post('/usuarios/:username/seguir', exigirOrigen, requerirSesion, limitar('seguir'), ...seguirHandler);
	app.delete('/usuarios/:username/seguir', exigirOrigen, requerirSesion, ...dejarHandler);
	app.get('/usuarios/:username/vinculo', ...estadoHandler);
	app.post('/usuarios/:username/cercano', exigirOrigen, requerirSesion, limitar('seguir'), ...cercanoHandler);
	app.delete('/usuarios/:username/cercano', exigirOrigen, requerirSesion, ...quitarCercanoHandler);
	return app;
}
