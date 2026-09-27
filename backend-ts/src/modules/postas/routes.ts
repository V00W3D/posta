// TYPE: Functional
// ROLE: Mapa de rutas de postas: método+path → middlewares+handler, sin lógica propia.
// RESPONSIBILITY: Declarar las 14 rutas de postas.
// MAIN OPERATION: postasRoutes monta listar/ver/crear/editar/posicion/resolver/borrar/mensajes×2/encuentro/catálogos×4.

import { Hono } from 'hono';
import { vValidator } from '@hono/valibot-validator';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';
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

// `:id` malformado es 404 sin oráculo (igual que inexistente): el contrato
// no distingue "uuid inválido" de "no está", así nadie enumera nada.
const UuidParam = v.object({ id: v.pipe(v.string(), v.uuid()) });
const ganchoId404 = (r: { success: boolean }) => {
	if (!r.success) throw new HTTPException(404, { message: 'No encontrado' });
};

export function postasRoutes(): Hono {
	const app = new Hono();
	app.get('/postas', listarHandler);
	app.get('/postas/:id', vValidator('param', UuidParam, ganchoId404), verHandler);
	app.post('/postas', requerirSesion, vValidator('json', CrearPostaInput, gancho400), crearHandler);
	app.patch(
		'/postas/:id',
		requerirSesion,
		vValidator('param', UuidParam, ganchoId404),
		vValidator('json', EditarPostaInput, gancho400),
		editarHandler
	);
	app.patch(
		'/postas/:id/posicion',
		requerirSesion,
		vValidator('param', UuidParam, ganchoId404),
		vValidator('json', PosicionInput, gancho400),
		posicionHandler
	);
	app.patch('/postas/:id/resolver', requerirSesion, vValidator('param', UuidParam, ganchoId404), resolverHandler);
	app.delete('/postas/:id', requerirSesion, vValidator('param', UuidParam, ganchoId404), borrarHandler);
	app.get('/postas/:id/mensajes', requerirSesion, vValidator('param', UuidParam, ganchoId404), mensajesListarHandler);
	app.post(
		'/postas/:id/mensajes',
		requerirSesion,
		vValidator('param', UuidParam, ganchoId404),
		vValidator('json', CrearMensajeInput, gancho400),
		mensajesCrearHandler
	);
	app.post(
		'/postas/:id/encuentro',
		requerirSesion,
		vValidator('param', UuidParam, ganchoId404),
		vValidator('json', EncuentroInput, gancho400),
		encuentroHandler
	);
	app.get('/categorias', categoriasHandler);
	app.get('/plantillas/:categoria', plantillaHandler);
	app.get('/zonas', zonasHandler);
	app.get('/zona/verificar', zonaVerificarHandler);
	return app;
}
