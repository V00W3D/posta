// TYPE: Functional
// ROLE: Prueba de que el backend no arranca sin SESSION_SECRET (INFRA-14).
// RESPONSIBILITY: Verificar que parseEnv falla en prod sin secreto y acepta el alias.
// MAIN OPERATION: parseEnv lanza con BUN_MODE=prod y secreto ausente/corto.

// Propósito: CA-INFRA-14-01 exige que sin SESSION_SECRET no arranque.
// Falla si prod acepta secreto ausente o corto; efecto: arranque abortado.
import { describe, expect, test } from 'bun:test';
import { parseEnv } from '../src/config/env.ts';

const BASE = { PG_USER: 'u', PG_DB: 'd', FRONTEND_URL: 'https://app.example.com' };

describe('CA-INFRA-14-01 sin SESSION_SECRET no arranca', () => {
	test('sin ningún secreto no arranca en prod', () => {
		expect(() => parseEnv({ ...BASE, BUN_MODE: 'prod' })).toThrow('SESSION_SECRET');
	});
	test('secreto corto no arranca en prod', () => {
		expect(() => parseEnv({ ...BASE, BUN_MODE: 'prod', SESSION_SECRET: 'corto' })).toThrow(
			'SESSION_SECRET'
		);
	});
	test('SESSION_SECRET largo arranca en prod', () => {
		const env = parseEnv({ ...BASE, BUN_MODE: 'prod', SESSION_SECRET: 'x'.repeat(32) });
		expect(env.TOKEN_SECRET).toHaveLength(32);
	});
	test('alias TOKEN_SECRET largo también arranca en prod', () => {
		const env = parseEnv({ ...BASE, BUN_MODE: 'prod', TOKEN_SECRET: 'y'.repeat(32) });
		expect(env.TOKEN_SECRET).toHaveLength(32);
	});
});
