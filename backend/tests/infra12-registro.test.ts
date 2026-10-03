// TYPE: Functional
// ROLE: Suite INFRA-12 — registro estructurado único con request_id y sin secretos.
// RESPONSIBILITY: Verificar los tres CA de INFRA-12 (sin clave en log, request_id en errores, sin console.*).
// MAIN OPERATION: tests bun que capturan stdout/stderr y recorren src buscando console.*.

// Los CA viven en tasks.md (card INFRA-12); las líneas tickeadas apuntan a este archivo.
import { describe, test, expect } from 'bun:test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { registrar, req, sufijo, _resetRateLimits, HAS_DB } from './helpers.ts';

const archivosTs = (dir: string, acc: string[] = []): string[] => {	for (const e of readdirSync(dir)) {
		const p = join(dir, e);
		if (statSync(p).isDirectory()) acc.push(...archivosTs(p, []));
		else if (p.endsWith('.ts')) acc.push(p);
	}
	return acc;
}

describe('INFRA-12 registro estructurado', () => {
	test('CA-INFRA-12-01: login con clave incorrecta no deja la clave en el registro', async () => {
		if (!HAS_DB) return;
		_resetRateLimits();
		const u = await registrar(`i12${sufijo()}`);
		const mala = 'Mala9999!distinta';
		let capturado = '';
		const origOut = process.stdout.write.bind(process.stdout);
		const origErr = process.stderr.write.bind(process.stderr);
		(process.stdout as { write: unknown }).write = ((c: string) => {
			capturado += c;
			return true;
		}) as typeof process.stdout.write;
		(process.stderr as { write: unknown }).write = ((c: string) => {
			capturado += c;
			return true;
		}) as typeof process.stderr.write;
		try {
			_resetRateLimits();
			await req('/login', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ identifier: u.username, password: mala })
			});
		} finally {
			(process.stdout as { write: unknown }).write = origOut as unknown;
			(process.stderr as { write: unknown }).write = origErr as unknown;
		}
		expect(capturado).not.toContain(mala);
		expect(capturado).not.toContain(u.password);
		// Cada línea de log es JSON con nivel y evento.
		for (const linea of capturado.split('\n').filter(Boolean)) {
			const obj = JSON.parse(linea) as Record<string, unknown>;
			expect(typeof obj.nivel).toBe('string');
			expect(typeof obj.evento).toBe('string');
		}
	});

	test('CA-INFRA-12-02: todo error trae el request_id del encabezado', async () => {
		for (const id of ['pedido-i12-a', 'pedido-i12-b']) {
			const r = await req('/ruta-que-no-existe-i12', { headers: { 'X-Request-Id': id } });
			expect(r.status).toBe(404);
			expect(r.headers.get('X-Request-Id')).toBe(id);
			expect((r.body as { error: { request_id: string } }).error.request_id).toBe(id);
		}
		// La línea de log del request lleva request_id, user_id y duracion_ms.
		let capturado = '';
		const origOut = process.stdout.write.bind(process.stdout);
		(process.stdout as { write: unknown }).write = ((c: string) => {
			capturado += c;
			return true;
		}) as typeof process.stdout.write;
		try {
			await req('/ruta-que-no-existe-i12', { headers: { 'X-Request-Id': 'pedido-i12-c' } });
		} finally {
			(process.stdout as { write: unknown }).write = origOut as unknown;
		}
		const linea = capturado
			.split('\n')
			.filter(Boolean)
			.map((l) => JSON.parse(l) as Record<string, unknown>)
			.find((o) => o.evento === 'request' && o.request_id === 'pedido-i12-c');
		expect(linea).toBeDefined();
		expect(typeof linea!.duracion_ms).toBe('number');
		expect('user_id' in linea!).toBe(true);
	});

	test('CA-INFRA-12-03: regla de lint prohíbe console.* (test como regla)', () => {
		const raiz = join(import.meta.dir, '..', 'src');
		const malos = archivosTs(raiz).filter(
			(f) => !f.endsWith('src/api/telemetry.ts') && /console\.(log|info|warn|error|debug)/.test(readFileSync(f, 'utf8'))
		);
		expect(malos).toEqual([]);
	});
});
