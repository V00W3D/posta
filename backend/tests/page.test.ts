// TYPE: Functional
// ROLE: Tests de la paginación única (offset con total, cursor sin total).
// RESPONSIBILITY: Fijar parseo, topes, 400 con campo y formas de respuesta.
// MAIN OPERATION: bun test page (puro, sin DB).

import { describe, expect, test } from 'bun:test';
import { answerCursor, answerOffset, parseCursor, parseOffset } from '../src/api/contract.ts';

describe('page', () => {
	test('offset: def por omisión, tope máximo y 400 ante basura', () => {
		expect(parseOffset({}, 20, 50)).toEqual({ limit: 20, offset: 0 });
		expect(parseOffset({ limit: '1000', offset: '-5' }, 20, 50)).toEqual({ limit: 50, offset: 0 });
		expect(parseOffset({ limit: '5', offset: '40' }, 20, 50)).toEqual({ limit: 5, offset: 40 });
		try {
			parseOffset({ limit: 'abc' }, 20, 50);
			throw new Error('debió fallar');
		} catch (e) {
			expect((e as { status: number }).status).toBe(400);
		}
	});
	test('cursor: nulo al inicio, tope y 400 ante basura', () => {
		expect(parseCursor({}, 50)).toEqual({ limit: 50, cursor: null });
		expect(parseCursor({ limit: '1000', cursor: 'abc' }, 50)).toEqual({ limit: 50, cursor: 'abc' });
		try {
			parseCursor({ limit: 'x' }, 50);
			throw new Error('debió fallar');
		} catch (e) {
			expect((e as { status: number }).status).toBe(400);
		}
	});
	test('answerOffset: headers con total y fin', async () => {
		const { Hono } = await import('hono');
		const app = new Hono();
		app.get('/a', (c) => answerOffset(c, [1, 2], 10, { limit: 2, offset: 0 }));
		app.get('/b', (c) => answerOffset(c, [9, 10], 10, { limit: 2, offset: 8 }));
		const a = await app.request('/a');
		expect(a.headers.get('x-total-count')).toBe('10');
		expect(a.headers.get('x-has-more')).toBe('true');
		const b = await app.request('/b');
		expect(b.headers.get('x-has-more')).toBe('false');
	});
	test('answerCursor: fila de más prueba que hay más sin COUNT', async () => {
		const { Hono } = await import('hono');
		const app = new Hono();
		app.get('/a', (c) => answerCursor(c, [{ id: '1' }, { id: '2' }, { id: '3' }], 2, (x) => x.id));
		app.get('/b', (c) => answerCursor(c, [{ id: '1' }], 2, (x) => x.id));
		const a = (await (await app.request('/a')).json()) as { items: unknown[]; next: unknown };
		expect(a.items.length).toBe(2);
		expect(a.next).toBe('2');
		const b = (await (await app.request('/b')).json()) as { items: unknown[]; next: unknown };
		expect(b.next).toBeNull();
	});
});
