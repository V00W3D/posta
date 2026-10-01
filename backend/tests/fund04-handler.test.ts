// TYPE: Functional
// ROLE: Tests CA-FUND-04-01 del handler único (404 :id, 400 query/body con field).
// RESPONSIBILITY: Verificar el borde de validación sobre la app real sin DB.
// MAIN OPERATION: CA-FUND-04-01 — :id malformado 404, query/body inválidas 400 {code,field,message}.

import { describe, test, expect } from 'bun:test';
import { Hono } from 'hono';
import { ErrorCampo } from 'posta-shared';
import { createApp } from '../src/config/http.ts';

const app = createApp();

// Ruta solo de test montada sobre la app real: ejerce el onError de
// producción ante un ErrorCampo sin envolver (FUND-03 PENDIENTE).
const soloTest = new Hono();
soloTest.get('/boom', () => {
	throw new ErrorCampo('bio', 'bio inválida de prueba');
});
app.route('/solo-test', soloTest);

describe('CA-FUND-04-01 · :id malformado da 404 sin oráculo', () => {
	test('GET /postas/no-es-uuid es 404 NOT_FOUND igual que inexistente', async () => {
		const mal = await app.request('/postas/no-es-uuid');
		expect(mal.status).toBe(404);
		const malBody = await mal.json();
		expect(malBody.error.code).toBe('NOT_FOUND');
		const ine = await app.request('/postas/00000000-0000-4000-8000-000000000000');
		expect(ine.status).toBe(404);
		expect((await ine.json()).error.code).toBe('NOT_FOUND');
	});
});

describe('CA-FUND-04-01 · query inválida da 400 con el campo', () => {
	test('GET /postas?limit=abc es 400 VALIDATION con field=limit', async () => {
		const res = await app.request('/postas?limit=abc');
		expect(res.status).toBe(400);
		const body = await res.json();
		expect(body.error.code).toBe('VALIDATION');
		expect(body.error.field).toBe('limit');
		expect(body.error.message).toContain('limit');
	});
});

describe('CA-FUND-04-01 · body inválido da 400 con el campo', () => {
	test('POST /register con body vacío es 400 con field', async () => {
		const res = await app.request('/register', {
			method: 'POST',
			body: JSON.stringify({}),
			headers: { 'content-type': 'application/json', origin: 'http://localhost:1420' }
		});
		expect(res.status).toBe(400);
		const body = await res.json();
		expect(body.error.code).toBe('VALIDATION');
		expect(typeof body.error.field).toBe('string');
		expect(body.error.field.length).toBeGreaterThan(0);
	});
});

describe('CA-FUND-04-01 · ErrorCampo sin envolver da 400 con field', () => {
	test('el onError de producción envuelve ErrorCampo en EX-03', async () => {
		const res = await app.request('/solo-test/boom');
		expect(res.status).toBe(400);
		const body = await res.json();
		expect(body.error).toMatchObject({ code: 'VALIDATION', field: 'bio' });
	});
});
