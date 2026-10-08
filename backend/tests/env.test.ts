import { describe, expect, test } from 'bun:test';
import { parseEnv } from '../src/env.ts';

// D4: MEDIOS_DIR pasa por env() parseado (default + override), no directo.
describe('parseEnv MEDIOS_DIR', () => {
	const base = { PG_USER: 'u', PG_DB: 'd' };
	test('defaults to ./uploads/media', () => {
		expect(parseEnv(base).MEDIOS_DIR).toBe('./uploads/media');
	});
	test('honors override', () => {
		expect(parseEnv({ ...base, MEDIOS_DIR: '/datos/medios' }).MEDIOS_DIR).toBe('/datos/medios');
	});
});
