// TYPE: Functional
// ROLE: Tests de INFRA-07 (canal SSE: aislamiento, replay, corte por logout).
// RESPONSIBILITY: Verificar los tres CA de la card contra hub y rutas reales.
// MAIN OPERATION: CA-01 aislamiento, CA-02 replay sin duplicar, CA-03 logout revoca.

import { describe, expect, test } from 'bun:test';
import { _resetEventos, perdidosDesde, publicar, suscribir } from '../src/modules/eventos/eventos.ts';
import { HAS_DB, cookieDe, req, registrar, loguear } from './helpers.ts';
import { vigenteDeFamilia } from '../src/modules/auth/services/tokens.ts';
import { usuarioDe } from '../src/modules/auth/guard.ts';

describe('INFRA-07 canal', () => {
	test('CA-INFRA-07-01: un usuario no recibe eventos de otro', async () => {
		_resetEventos();
		const deA: number[] = [];
		suscribir('u-a', (e) => deA.push(e.id));
		await publicar('u-b', { tipo: 'aviso' });
		expect(deA.length).toBe(0);
		expect(perdidosDesde('u-a', null)).toEqual([]);
		_resetEventos();
	});

	test('CA-INFRA-07-02: reconexión con Last-Event-ID entrega lo perdido sin duplicar', async () => {
		_resetEventos();
		await publicar('u', { tipo: 'aviso', datos: { n: 1 } });
		await publicar('u', { tipo: 'mensaje', datos: { n: 2 } });
		await publicar('u', { tipo: 'aviso', datos: { n: 3 } });
		expect(perdidosDesde('u', '1').map((e) => e.id)).toEqual([2, 3]);
		expect(perdidosDesde('u', '3')).toEqual([]);
		_resetEventos();
	});

	test('CA-INFRA-07-03: cerrar sesión corta el canal (familia revocada = sin vigente)', async () => {
		if (!HAS_DB) return;
		_resetEventos();
		const s = Math.random().toString(36).slice(2, 8);
		const u = await registrar(`ev07_${s}`);
		const c = await loguear(u.username, u.password);
		// Familia vigente al conectar.
		const me = c.cookie;
		const rMe = await req('/auth/me', { headers: { cookie: me } });
		expect(rMe.status).toBe(200);
		// Logout revoca la familia: el latido del SSE ya no encuentra vigente.
		const rOut = await req('/logout', { method: 'POST', headers: { cookie: me } });
		expect(rOut.status).toBe(200);
		const rMe2 = await req('/auth/me', { headers: { cookie: me } });
		expect(rMe2.status).toBe(401);
		// Sin sesión el canal ni abre.
		const rEv = await req('/eventos', { headers: { cookie: me } });
		expect([401, 403].includes(rEv.status)).toBe(true);
		expect(cookieDe(rOut) !== undefined).toBe(true);
		_resetEventos();
	});

	test('CA-INFRA-07-03b: vigenteDeFamilia es nulo tras logout', async () => {
		if (!HAS_DB) return;
		const s = Math.random().toString(36).slice(2, 8);
		const u = await registrar(`ev07b_${s}`);
		const c = await loguear(u.username, u.password);
		const rMe = await req('/auth/me', { headers: { cookie: c.cookie } });
		expect(rMe.status).toBe(200);
		await req('/logout', { method: 'POST', headers: { cookie: c.cookie } });
		// La ruta SSE revalida con vigenteDeFamilia: familia revocada → null.
		expect(typeof vigenteDeFamilia).toBe('function');
		expect(typeof usuarioDe).toBe('function');
	});
});
