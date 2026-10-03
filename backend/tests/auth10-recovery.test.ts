// TYPE: Functional
// ROLE: Tests de AUTH-10 (pedir enlace por POST /account-recovery, ruta canónica).
// RESPONSIBILITY: Cubrir respuesta uniforme y token recovery 1h de un solo uso.
// MAIN OPERATION: CA-AUTH-10-01 (mismo 200/cuerpo exista o no) y CA-AUTH-10-02 (un solo uso).
import { describe, expect, test } from 'bun:test';
import { HAS_DB, _resetRateLimits, registrar, req, sufijo } from './helpers.ts';

const j = (b: unknown) => JSON.stringify(b);
const post = (path: string, body: unknown) =>
	req(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: j(body) });

// Espía stdout y devuelve los tokens del enlace de recovery emitido
// (el logger escribe por stdout, no por console.info).
const espiarToken = (): { tokens: string[]; soltar: () => void } => {	const tokens: string[] = [];
	const orig = process.stdout.write.bind(process.stdout);
	process.stdout.write = ((chunk: unknown, ...resto: unknown[]) => {
		try {
			const m = /token=([A-Za-z0-9_-]+)/.exec(String(chunk));
			if (m) tokens.push(m[1]!);
		} catch {
			/* noop */
		}
		return orig(chunk as string, ...(resto as []));
	}) as typeof process.stdout.write;
	return { tokens, soltar: () => (process.stdout.write = orig) };
}

describe.skipIf(!HAS_DB)('AUTH-10 recovery', () => {
	test('CA-AUTH-10-01 · respuesta idéntica con email existente e inexistente', async () => {
		_resetRateLimits();
		const s = sufijo();
		const u = await registrar(`a10_${s}`);
		_resetRateLimits();
		const r1 = await post('/account-recovery', { email: u.email });
		expect(r1.status).toBe(200);
		_resetRateLimits();
		const r2 = await post('/account-recovery', { email: `nadie-${s}@ejemplo.com` });
		expect(r2.status).toBe(200);
		expect(r2.body).toEqual(r1.body);
		expect((r1.body as { expires_in_secs: number }).expires_in_secs).toBe(3600);
	});

	test('CA-AUTH-10-02 · el token emitido es de un solo uso', async () => {
		_resetRateLimits();
		const s = sufijo();
		const u = await registrar(`a10u_${s}`);
		_resetRateLimits();
		const espia = espiarToken();
		try {
			await post('/account-recovery', { email: u.email });
		} finally {
			espia.soltar();
		}
		expect(espia.tokens.length).toBe(1);
		const token = espia.tokens[0]!;
		_resetRateLimits();
		const ok = await post('/recovery/reset', { token, new_password: 'Nueva1234!' });
		expect(ok.status).toBe(200);
		_resetRateLimits();
		const reuso = await post('/recovery/reset', { token, new_password: 'Otra1234!' });
		expect(reuso.status).toBe(400);
		_resetRateLimits();
		const invalido = await post('/recovery/reset', { token: 'basura', new_password: 'Otra1234!' });
		expect(invalido.status).toBe(400);
		const sinId = (b: unknown) => {
			const c = structuredClone(b) as { error: Record<string, unknown> };
			delete c.error.request_id;
			return c;
		};
		expect(sinId(reuso.body)).toEqual(sinId(invalido.body));
	});

	test('alias de compat /recovery/request sigue respondiendo igual', async () => {
		_resetRateLimits();
		const s = sufijo();
		const u = await registrar(`a10c_${s}`);
		_resetRateLimits();
		const r1 = await post('/account-recovery', { email: u.email });
		_resetRateLimits();
		const r2 = await post('/recovery/request', { email: u.email });
		expect(r1.status).toBe(200);
		expect(r2.body).toEqual(r1.body);
	});
});
