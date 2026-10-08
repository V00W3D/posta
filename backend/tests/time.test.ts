import { describe, expect, test } from 'bun:test';
import { msOf } from '../src/time.ts';

// E1: único parseo fecha→ms; équivale a new Date(v).getTime() salvo null,
// donde NaN es más honesto que época (y en comparaciones da igual: false).
describe('msOf', () => {
	test('parses Date, ISO and epoch', () => {
		const d = new Date('2026-01-02T03:04:05.000Z');
		expect(msOf(d)).toBe(d.getTime());
		expect(msOf('2026-01-02T03:04:05.000Z')).toBe(d.getTime());
		expect(msOf(d.getTime())).toBe(d.getTime());
	});
	test('nullish is NaN, never epoch', () => {
		expect(msOf(null)).toBeNaN();
		expect(msOf(undefined)).toBeNaN();
		expect(Number.isNaN(msOf(null))).toBe(true);
	});
});

describe('aliveRows', () => {
	test('keeps unexpired, newest first, honoring extra', async () => {
		const { aliveRows, nowMs } = await import('../src/time.ts');
		const t = nowMs();
		const rows = [
			{ id: 'old', exp: new Date(t - 1000).toISOString(), seen: new Date(t - 3000).toISOString(), fam: 'f' },
			{ id: 'new', exp: new Date(t + 60000).toISOString(), seen: new Date(t - 1000).toISOString(), fam: 'f' },
			{ id: 'nofam', exp: new Date(t + 60000).toISOString(), seen: new Date(t).toISOString(), fam: '' }
		];
		const out = aliveRows(rows, { expiresOf: (r) => Date.parse(r.exp), latestOf: (r) => Date.parse(r.seen), extra: (r) => Boolean(r.fam) });
		expect(out.map((r) => r.id)).toEqual(['new']);
	});
});
