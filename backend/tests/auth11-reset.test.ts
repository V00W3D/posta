// TYPE: Functional
// ROLE: Tests de AUTH-11 (reset por POST /account-recovery/reset, ruta canónica).
// RESPONSIBILITY: Cubrir reuso, revocación condicional y alias de compat.
// MAIN OPERATION: CA-AUTH-11-01 (reuso 400 idéntico) y CA-AUTH-11-02 (cerrar sesiones).
import { describe, expect, test } from 'bun:test';
import { HAS_DB, _resetRateLimits, loguear, registrar, req, sufijo } from './helpers.ts';

const j = (b: unknown) => JSON.stringify(b);
const post = (path: string, body: unknown) =>
	req(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: j(body) });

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

const pedirToken = async (email: string): Promise<string> => {	_resetRateLimits();
	const espia = espiarToken();
	try {
		await post('/account-recovery', { email });
	} finally {
		espia.soltar();
	}
	if (espia.tokens.length < 1) throw new Error('no se emitió token de recovery');
	return espia.tokens[espia.tokens.length - 1]!;
}

describe.skipIf(!HAS_DB)('AUTH-11 reset', () => {
	test('CA-AUTH-11-01 · reutilizar el enlace falla con 400 genérico idéntico', async () => {
		_resetRateLimits();
		const s = sufijo();
		const u = await registrar(`a11_${s}`);
		const token = await pedirToken(u.email);
		_resetRateLimits();
		const ok = await post('/account-recovery/reset', { token, new_password: 'Nueva1234!' });
		expect(ok.status).toBe(200);
		_resetRateLimits();
		const reuso = await post('/account-recovery/reset', { token, new_password: 'Otra1234!' });
		expect(reuso.status).toBe(400);
		_resetRateLimits();
		const invalido = await post('/account-recovery/reset', {
			token: 'basura',
			new_password: 'Otra1234!'
		});
		expect(invalido.status).toBe(400);
		const sinId = (b: unknown) => {
			const c = structuredClone(b) as { error: Record<string, unknown> };
			delete c.error.request_id;
			return c;
		};
		expect(sinId(reuso.body)).toEqual(sinId(invalido.body));
	});

	test('CA-AUTH-11-02 · con cerrar sesiones todas las previas quedan revocadas', async () => {
		_resetRateLimits();
		const s = sufijo();
		const u = await registrar(`a11c_${s}`);
		const cli = await loguear(u.username);
		const antes = await cli.llamar('/me/sesiones');
		expect(antes.status).toBe(200);
		const token = await pedirToken(u.email);
		_resetRateLimits();
		const r = await post('/account-recovery/reset', {
			token,
			new_password: 'Nueva1234!',
			cerrar_sesiones: true
		});
		expect(r.status).toBe(200);
		const despues = await cli.llamar('/me/sesiones');
		expect(despues.status).toBe(401);
	});

	test('sin cerrar sesiones la sesión previa sigue válida; alias /recovery/reset responde igual', async () => {
		_resetRateLimits();
		const s = sufijo();
		const u = await registrar(`a11s_${s}`);
		const cli = await loguear(u.username);
		const token = await pedirToken(u.email);
		_resetRateLimits();
		const r = await post('/recovery/reset', {
			token,
			new_password: 'Nueva1234!',
			cerrar_sesiones: false
		});
		expect(r.status).toBe(200);
		const sigue = await cli.llamar('/me/sesiones');
		expect(sigue.status).toBe(200);
	});
});
