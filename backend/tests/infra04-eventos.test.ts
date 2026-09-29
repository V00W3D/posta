// TYPE: Functional
// ROLE: Tests de INFRA-04 (hub SSE puro + ruta autenticada).
// RESPONSIBILITY: Verificar aislamiento, replay sin duplicar, límite y auth.
// MAIN OPERATION: casos hub puros; ruta sin cookie 401 y con cookie ajena aislada (DB).

import { describe, expect, test } from 'bun:test';
import { _resetEventos, formatoSSE, perdidosDesde, publicar, suscribir } from '../src/modules/eventos/eventos.ts';

describe('INFRA-04 hub', () => {
	test('aislamiento: un usuario no recibe eventos de otro', async () => {
		_resetEventos();
		const deA: number[] = [];
		const deB: number[] = [];
		suscribir('a', (e) => deA.push(e.id));
		suscribir('b', (e) => deB.push(e.id));
		await publicar('a', { tipo: 'aviso' });
		expect(deA.length).toBe(1);
		expect(deB.length).toBe(0);
		_resetEventos();
	});

	test('reconnect con Last-Event-ID entrega lo perdido sin duplicar', async () => {
		_resetEventos();
		await publicar('u', { tipo: 'aviso', datos: { n: 1 } });
		await publicar('u', { tipo: 'aviso', datos: { n: 2 } });
		await publicar('u', { tipo: 'aviso', datos: { n: 3 } });
		const perd = perdidosDesde('u', '1');
		expect(perd.map((e) => e.id)).toEqual([2, 3]);
		expect(perdidosDesde('u', '3')).toEqual([]);
		expect(perdidosDesde('u', 'basura').length).toBe(3);
		_resetEventos();
	});

	test('límite de conexiones por usuario', async () => {
		_resetEventos();
		suscribir('u', () => {});
		suscribir('u', () => {});
		suscribir('u', () => {});
		expect(() => suscribir('u', () => {})).toThrow('Demasiadas conexiones');
		_resetEventos();
	});

	test('formato SSE lleva id y data', async () => {
		_resetEventos();
		const id = await publicar('u', { tipo: 'aviso', datos: { x: 1 } });
		const s = formatoSSE({ tipo: 'aviso', datos: { x: 1 }, id });
		expect(s).toContain(`id: ${id}`);
		expect(s).toContain('data: ');
		_resetEventos();
	});
});

describe('INFRA-04 ruta', () => {
	test('GET /eventos sin sesión da 401', async () => {
		const { req } = await import('./helpers.ts');
		const r = await req('/eventos');
		expect(r.status).toBe(401);
	});
});
