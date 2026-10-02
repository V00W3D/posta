// TYPE: Functional
// ROLE: Tests de outcomes: el contrato da voz a los throws pelados.
// RESPONSIBILITY: Fijar que `throw new HTTPException(404)` responde el mensaje
// del contrato y que el mensaje propio siempre gana.
// MAIN OPERATION: bun test outcomes (sin DB, app real en memoria).

import { describe, expect, test } from 'bun:test';
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { createApp } from '../src/config/http.ts';
import { defineEndpoint } from '../src/api/mount.ts';

const appOf = () => {
	const bare = defineEndpoint(
		{
			path: '/probar',
			method: 'GET',
			summary: 't',
			tags: ['t'],
			guards: [],
			I: [],
			outcomes: { 200: 'OK', 404: 'Esa posta no existe' }
		},
		async () => {
			throw new HTTPException(404);
		}
	);
	const loud = defineEndpoint(
		{
			path: '/fuerte',
			method: 'GET',
			summary: 't',
			tags: ['t'],
			guards: [],
			I: [],
			outcomes: { 200: 'OK', 404: 'Esa posta no existe' }
		},
		async () => {
			throw new HTTPException(404, { message: 'Mensaje propio' });
		}
	);
	const app = createApp();
	app.route('/', bare);
	app.route('/', loud);
	return app;
};

describe('outcomes', () => {
	test('throw pelado responde el mensaje del contrato', async () => {
		const r = await appOf().request('/probar');
		expect(r.status).toBe(404);
		expect(((await r.json()) as { error: { message: string } }).error.message).toBe('Esa posta no existe');
	});
	test('mensaje propio siempre gana', async () => {
		const r = await appOf().request('/fuerte');
		expect(r.status).toBe(404);
		expect(((await r.json()) as { error: { message: string } }).error.message).toBe('Mensaje propio');
	});
});
