// Núcleo: auth (Argon2 de Bun + tokens SHA-256 directos).
import { describe, test, expect } from 'bun:test';
import { createHash, randomUUID } from 'node:crypto';

describe('auth', () => {
	test('hash + verify ok/falla (Bun.password argon2id)', async () => {
		const h = await Bun.password.hash('clave-secreta-123', { algorithm: 'argon2id' });
		expect(await Bun.password.verify('clave-secreta-123', h)).toBe(true);
		expect(await Bun.password.verify('otra-clave', h)).toBe(false);
	});
	test('tokens: huella SHA-256 estable', () => {
		const token = randomUUID().replaceAll('-', '') + randomUUID().replaceAll('-', '');
		const huella = createHash('sha256').update(token, 'utf8').digest('hex');
		expect(token.length).toBeGreaterThan(30);
		expect(huella).toBe(createHash('sha256').update(token, 'utf8').digest('hex'));
	});
});

