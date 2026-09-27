// TYPE: Functional
// ROLE: Mapa de rutas de postas: método+path → middlewares+handler, sin lógica propia.
// RESPONSIBILITY: Declarar las 15 rutas de postas (incluye el vivo).
// MAIN OPERATION: postasRoutes monta listar/ver/crear/editar/posicion/resolver/borrar/mensajes×2/encuentro/catálogos×4/vivo.

import { Hono } from 'hono';
import { vValidator } from '@hono/valibot-validator';
import { HTTPException } from 'hono/http-exception';
import { listarHandler } from './controllers/listar.ts';
import { verHandler } from './controllers/ver.ts';
import { crearHandler } from './controllers/crear.ts';
import { editarHandler } from './controllers/editar.ts';
import { posicionHandler } from './controllers/posicion.ts';
import { resolverHandler } from './controllers/resolver.ts';
import { borrarHandler } from './controllers/borrar.ts';
import { mensajesListarHandler } from './controllers/mensajes-listar.ts';
import { mensajesCrearHandler } from './controllers/mensajes-crear.ts';
import { encuentroHandler } from './controllers/encuentro.ts';
import { categoriasHandler } from './controllers/categorias.ts';
import { plantillaHandler } from './controllers/plantilla.ts';
import { zonasHandler } from './controllers/zonas.ts';
import { zonaVerificarHandler } from './controllers/zona-verificar.ts';
import { manejarVivo } from './controllers/vivo.ts';
import { requerirSesion } from '../auth/guard.ts';
import { CrearPostaInput } from './contracts/crear.ts';
import { EditarPostaInput } from './contracts/editar.ts';
import { PosicionInput } from './contracts/posicion.ts';
import { CrearMensajeInput, EncuentroInput } from './contracts/mensajes.ts';

// 400 VALIDATION con el mismo detalle que el parseo manual (campo: motivo; body si no hay ruta).
const gancho400 = (r: {
	success: boolean;
	issues?: Array<{ message: string; path?: Array<{ key?: unknown }> }>;
}) => {
	if (!r.success) {
		const detalle = (r.issues ?? [])
			.map((i) => {
				const path =
					(i.path ?? [])
						.map((p) => String(p.key ?? ''))
						.filter(Boolean)
						.join('.') || 'body';
				return `${path}: ${i.message}`;
			})
			.join('; ');
		throw new HTTPException(400, { message: `Datos inválidos: ${detalle}` });
	}
};

export function postasRoutes(): Hono {
	const app = new Hono();
	app.get('/postas', listarHandler);
	app.get('/postas/:id', verHandler);
	app.post('/postas', requerirSesion, vValidator('json', CrearPostaInput, gancho400), crearHandler);
	app.patch(
		'/postas/:id',
		requerirSesion,
		vValidator('json', EditarPostaInput, gancho400),
		editarHandler
	);
	app.patch(
		'/postas/:id/posicion',
		requerirSesion,
		vValidator('json', PosicionInput, gancho400),
		posicionHandler
	);
	app.patch('/postas/:id/resolver', requerirSesion, resolverHandler);
	app.delete('/postas/:id', requerirSesion, borrarHandler);
	app.get('/postas/:id/mensajes', requerirSesion, mensajesListarHandler);
	app.post(
		'/postas/:id/mensajes',
		requerirSesion,
		vValidator('json', CrearMensajeInput, gancho400),
		mensajesCrearHandler
	);
	app.post(
		'/postas/:id/encuentro',
		requerirSesion,
		vValidator('json', EncuentroInput, gancho400),
		encuentroHandler
	);
	app.get('/categorias', categoriasHandler);
	app.get('/plantillas/:categoria', plantillaHandler);
	app.get('/zonas', zonasHandler);
	app.get('/zona/verificar', zonaVerificarHandler);
	app.get('/tablero/vivo', manejarVivo());
	return app;
}
