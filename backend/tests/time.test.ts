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
