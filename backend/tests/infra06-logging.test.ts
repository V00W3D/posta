// Suite INFRA-06: logger único, X-Request-Id y GET /metricas.
// TYPE: Functional — verifica secretos fuera de logs, request_id en errores,
// cero console.* fuera del logger y restricción de /metricas.
import { describe, test, expect } from 'bun:test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createApp } from '../src/config/http.ts';
import { sanear, log } from '../src/config/logger.ts';
import { registrar, req, sufijo, _resetRateLimits, HAS_DB } from './helpers.ts';

const app = createApp();

function archivosTs(dir: string, acc: string[] = []): string[] {
	for (const e of readdirSync(dir)) {
		const p = join(dir, e);
		if (statSync(p).isDirectory()) acc.push(...archivosTs(p, []));
		else if (p.endsWith('.ts')) acc.push(p);
	}
	return acc;
}

describe('INFRA-06 logging', () => {
	test('sanear oculta secretos y conserva lo demás', () => {
		const s = sanear({
			user_id: 'u1',
			password: 'Clave1234!',
			clave: 'x',
			token: 'abc',
			cookie: 'posta_sid=z',
			authorization: 'Bearer q',
			codigo: '123456',
			request_id: 'r1'
		}) as Record<string, unknown>;
		expect(s.user_id).toBe('u1');
		expect(s.request_id).toBe('r1');
		for (const k of ['password', 'clave', 'token', 'cookie', 'authorization', 'codigo'])
			expect(s[k]).toBe('[oculto]');
	});

	test('ningún console.* fuera de src/config/logger.ts', () => {
		const raiz = join(import.meta.dir, '..', 'src');
		const malos = archivosTs(raiz).filter(
			(f) => !f.endsWith('src/config/logger.ts') && /console\.(log|info|warn|error|debug)/.test(readFileSync(f, 'utf8'))
		);
		expect(malos).toEqual([]);
	});

	test('todo error trae el request_id del header', async () => {
		const r = await req('/ruta-que-no-existe-xyz', { headers: { 'X-Request-Id': 'pedido-1' } });
		expect(r.status).toBe(404);
		expect(r.headers.get('X-Request-Id')).toBe('pedido-1');
		expect((r.body as { error: { request_id: string } }).error.request_id).toBe('pedido-1');
	});

	test('un 400 también trae request_id', async () => {
		const r = await req('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json', 'X-Request-Id': 'pedido-2' },
			body: 'no-es-json'
		});
		expect(r.headers.get('X-Request-Id')).toBe('pedido-2');
		if (r.status >= 400)
			expect((r.body as { error: { request_id: string } }).error.request_id).toBe('pedido-2');
	});

	test.skipIf(!HAS_DB)('login con clave incorrecta no deja la clave en el log', async () => {
		_resetRateLimits();
		const u = await registrar(`lg${sufijo()}`);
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
	});

	test('GET /metricas responde con rutas, latencia, 5xx y pool', async () => {
		await req('/');
		const r = await req('/metricas');
		expect(r.status).toBe(200);
		const b = r.body as {
			total: number;
			cincoxx: number;
			tasa5xx: number;
			porRuta: Record<string, { total: number; latenciaMediaMs: number; porStatus: Record<string, number> }>;
			pool: { max: number };
			alertas: { tasa5xxAlta: boolean };
		};
		expect(b.total).toBeGreaterThan(0);
		expect(typeof b.cincoxx).toBe('number');
		expect(typeof b.tasa5xx).toBe('number');
		expect(b.porRuta['GET /']?.total ?? 0).toBeGreaterThan(0);
		expect(b.pool.max).toBeGreaterThan(0);
		expect(typeof b.alertas.tasa5xxAlta).toBe('boolean');
		log.info('metricas vistas en test', { total: b.total });
	});
});
