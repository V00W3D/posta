// TYPE: Functional
// ROLE: Prueba de que el backend no arranca en prod sin secreto real.
// RESPONSIBILITY: Verificar que parseEnv falla en prod sin TOKEN_SECRET o corto.
// MAIN OPERATION: parseEnv lanza con BUN_MODE=prod y secreto ausente/débil.

// Propósito: INFRA-05 exige que sin secreto no arranque. Falla si prod
// acepta secreto ausente o corto; efecto: despliegue sin secreto aborta.
import { describe, expect, test } from 'bun:test';
import { parseEnv } from '../src/config/env.ts';

const BASE = { PG_USER: 'u', PG_DB: 'd', FRONTEND_URL: 'https://app.example.com' };

describe('env prod exige secreto', () => {
	test('sin TOKEN_SECRET no arranca en prod', () => {
		expect(() => parseEnv({ ...BASE, BUN_MODE: 'prod' })).toThrow('TOKEN_SECRET');
	});
	test('secreto corto no arranca en prod', () => {
		expect(() => parseEnv({ ...BASE, BUN_MODE: 'prod', TOKEN_SECRET: 'corto' })).toThrow(
			'TOKEN_SECRET'
		);
	});
	test('secreto largo arranca en prod', () => {
		const env = parseEnv({ ...BASE, BUN_MODE: 'prod', TOKEN_SECRET: 'x'.repeat(32) });
		expect(env.TOKEN_SECRET).toHaveLength(32);
	});
	test('en dev el secreto es opcional', () => {
		const env = parseEnv({ ...BASE, BUN_MODE: 'dev' });
		expect(env.TOKEN_SECRET.length).toBeGreaterThan(0);
	});
});
