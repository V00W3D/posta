// Tests puros del schema de entorno (sin DB): parseEnv válido/inválido.
// TYPE: Functional — tests del contrato de configuración.
import { describe, test, expect } from 'bun:test';
import { parseEnv } from '../src/config/env.ts';

const BASE = { PG_USER: 'posta', PG_PASS: 'posta_dev_2026', PG_DB: 'posta' };

describe('env', () => {
	test('defaults dev: host, puertos, frontend local, secure apagado', () => {
		const e = parseEnv({ ...BASE });
		expect(e.PG_HOST).toBe('127.0.0.1');
		expect(e.PG_PORT).toBe(5432);
		expect(e.BUN_MODE).toBe('dev');
		expect(e.PORT).toBe(8081);
		expect(e.FRONTEND_URL).toBe('http://localhost:1420');
		expect(e.COOKIE_SECURE).toBe(false);
		expect(e.POOL_MAX).toBe(5);
		expect(e.LOG_LEVEL).toBe('info');
		expect(e.PG_URL).toBe('postgres://posta:posta_dev_2026@127.0.0.1:5432/posta');
	});
	test('PG_URL encodea el password con caracteres especiales', () => {
		const e = parseEnv({ ...BASE, PG_PASS: 'p@ss:w/d' });
		expect(e.PG_URL).toBe('postgres://posta:p%40ss%3Aw%2Fd@127.0.0.1:5432/posta');
	});
	test('sin password: no mete el : en la URL', () => {
		const e = parseEnv({ PG_USER: 'posta', PG_DB: 'posta' });
		expect(e.PG_URL).toBe('postgres://posta@127.0.0.1:5432/posta');
	});
	test('prod exige FRONTEND_URL explícita y prende secure', () => {
		expect(() => parseEnv({ ...BASE, BUN_MODE: 'prod' })).toThrow('FRONTEND_URL');
		const e = parseEnv({
			...BASE,
			BUN_MODE: 'prod',
			FRONTEND_URL: 'https://posta.ejemplo.com',
			TOKEN_SECRET: 'x'.repeat(32)
		});
		expect(e.COOKIE_SECURE).toBe(true);
	});
	test('COOKIE_SECURE explícito manda sobre el modo', () => {
		expect(parseEnv({ ...BASE, COOKIE_SECURE: '1' }).COOKIE_SECURE).toBe(true);
		expect(
			parseEnv({
				...BASE,
				BUN_MODE: 'prod',
				FRONTEND_URL: 'https://x.com',
				TOKEN_SECRET: 'x'.repeat(32),
				COOKIE_SECURE: '0'
			}).COOKIE_SECURE
		).toBe(false);
	});
	test('falta requerido: mensaje claro', () => {
		expect(() => parseEnv({ PG_DB: 'posta' })).toThrow('PG_USER');
		expect(() => parseEnv({ PG_USER: 'posta' })).toThrow('PG_DB');
	});
	test('FRONTEND_URL sin esquema: mensaje claro', () => {
		expect(() => parseEnv({ ...BASE, FRONTEND_URL: 'localhost:1420' })).toThrow('FRONTEND_URL');
	});
});
