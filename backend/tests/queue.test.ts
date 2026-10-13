import { describe, expect, test } from 'bun:test';
import { MAX_ATTEMPTS, backoffMs } from '../src/api/jobs/queue.ts';

// R1: backoff exponencial con tope de 10 minutos, puro y sin base.
describe('queue backoff', () => {
	test('crece exponencial desde 30s y topa en 10min', () => {
		expect(backoffMs(0)).toBe(30_000);
		expect(backoffMs(1)).toBe(60_000);
		expect(backoffMs(2)).toBe(120_000);
		expect(backoffMs(100)).toBe(600_000);
	});
	test('el tope de intentos es 5', () => {
		expect(MAX_ATTEMPTS).toBe(5);
	});
});
