// TYPE: Functional
// ROLE: Aceptación PERF-02: bio de hasta 280 y nombres vía PATCH /me/perfil.
// RESPONSIBILITY: Verificar 400 con campo ante bio de 281 y edición feliz.
// MAIN OPERATION: perf02 — bio larga, vaciado que borra, nombres y /me/perfil.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, registrar, req, sufijo, _resetRateLimits } from './helpers.ts';

const DB = HAS_DB ? describe : describe.skip;

DB('PERF-02 editar foto, bio y nombres', () => {
	test('foto inválida da 400 con campo; vaciar borra; bio de 161 da 400', async () => {
		const u = `perf02_${sufijo()}`;
		await registrar(u);
		_resetRateLimits();
		const c = await loguear(u);

		const mala = await c.llamar('/cuenta/foto', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ foto_url: 'javascript:alert(1)' })
		});
		expect(mala.status).toBe(400);
		expect(JSON.stringify(mala.body)).toMatch('foto_url');

		const ok = await c.llamar('/cuenta/foto', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ foto_url: 'https://ejemplo.com/foto.png' })
		});
		expect(ok.status).toBe(200);

		const borra = await c.llamar('/cuenta/foto', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ foto_url: '' })
		});
		expect(borra.status).toBe(200);
		expect((borra.body as { foto_url: string | null }).foto_url).toBeNull();

		const larga = await c.llamar('/cuenta/bio', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ bio: 'x'.repeat(281) })
		});
		expect(larga.status).toBe(400);
		expect(JSON.stringify(larga.body)).toMatch('bio');
		// CA-PERF-02-01: 281 también da 400 con campo vía PATCH /me/perfil.
		const largaPerfil = await c.llamar('/me/perfil', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ bio: 'x'.repeat(281) })
		});
		expect(largaPerfil.status).toBe(400);
		expect(JSON.stringify(largaPerfil.body)).toMatch('bio');
		const vale280 = await c.llamar('/me/perfil', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ bio: 'x'.repeat(280) })
		});
		expect(vale280.status).toBe(200);

		const vacia = await c.llamar('/cuenta/bio', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ bio: 'hola' })
		});
		expect(vacia.status).toBe(200);
		const borraBio = await c.llamar('/cuenta/bio', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ bio: '' })
		});
		expect((borraBio.body as { bio: string | null }).bio).toBeNull();
	});

	test('nombres: GET precarga y PATCH reemplaza; sin apellido da 400', async () => {
		const u = `perf02n_${sufijo()}`;
		await registrar(u);
		_resetRateLimits();
		const c = await loguear(u);
		const get = await c.llamar('/cuenta/nombres');
		expect(get.status).toBe(200);
		const mal = await c.llamar('/cuenta/nombres', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ first_name: 'Ana', middle_names: [], last_names: [] })
		});
		expect(mal.status).toBe(400);
		expect(JSON.stringify(mal.body)).toMatch('last_names');
		const bien = await c.llamar('/cuenta/nombres', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ first_name: 'Ana', middle_names: ['María'], last_names: ['Pérez'] })
		});
		expect(bien.status).toBe(200);
		expect((bien.body as { first_name: string }).first_name).toBe('Ana');
		const get2 = await c.llamar('/cuenta/nombres');
		expect((get2.body as { last_names: string[] }).last_names).toEqual(['Pérez']);
	});

	test('sin sesión da 401', async () => {
		const r = await req('/cuenta/nombres');
		expect(r.status).toBe(401);
	});

	test('PATCH /me/perfil edita bio y nombres juntos; cuerpo vacío da 400', async () => {
		const u = `perf02p_${sufijo()}`;
		await registrar(u);
		_resetRateLimits();
		const c = await loguear(u);
		const vacio = await c.llamar('/me/perfil', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({})
		});
		expect(vacio.status).toBe(400);
		const junto = await c.llamar('/me/perfil', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				bio: 'Soy de la cuadra',
				first_name: 'Ana',
				middle_names: [],
				last_names: ['Pérez']
			})
		});
		expect(junto.status).toBe(200);
		expect((junto.body as { bio: string }).bio).toBe('Soy de la cuadra');
		expect((junto.body as { first_name: string }).first_name).toBe('Ana');
		const sin = await req('/me/perfil', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ bio: 'x' }) });
		expect(sin.status).toBe(401);
	});
});
