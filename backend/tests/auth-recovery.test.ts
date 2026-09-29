// TYPE: Functional
// ROLE: Tests de recupero de cuenta (AUTH-09).
// RESPONSIBILITY: Cubrir request uniforme, reset feliz/reuso/vencido/débil y revocación de sesiones.
// MAIN OPERATION: pedido 200 sin oráculo + reset de un solo uso con 400 uniforme.
import { describe, expect, test } from 'bun:test';
import { HAS_DB, _resetRateLimits, cookieDe, loguear, registrar, req, sufijo } from './helpers.ts';
import { fijarReloj, restablecerReloj } from '../src/modules/auth/services/tokens.ts';

const j = (b: unknown) => JSON.stringify(b);
const post = (path: string, body: unknown) =>
	req(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: j(body) });

// Espía la salida estándar y devuelve el token del enlace de recovery emitido
// (el logger escribe por stdout, no por console.info).
function espiarToken(): { tokens: string[]; soltar: () => void } {
	const tokens: string[] = [];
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

describe.skipIf(!HAS_DB)('AUTH-09 recovery', () => {
	test('request 200 uniforme exista o no el email (mismo cuerpo)', async () => {
		_resetRateLimits();
		const s = sufijo();
		const u = await registrar(`rec${s}`);
		_resetRateLimits();
		const r1 = await post('/recovery/request', { email: u.email });
		expect(r1.status).toBe(200);
		_resetRateLimits();
		const r2 = await post('/recovery/request', { email: `nadie-${s}@ejemplo.com` });
		expect(r2.status).toBe(200);
		expect(r2.body).toEqual(r1.body);
		expect((r1.body as { expires_in_secs: number }).expires_in_secs).toBe(3600);
	});

	test('reset feliz, reuso 400, clave débil 400 con campo', async () => {
		_resetRateLimits();
		const s = sufijo();
		const u = await registrar(`rst${s}`);
		const cli = await loguear(u.username);
		_resetRateLimits();
		const espia = espiarToken();
		try {
			await post('/recovery/request', { email: u.email });
		} finally {
			espia.soltar();
		}
		expect(espia.tokens.length).toBe(1);
		const token = espia.tokens[0]!;
		// clave débil → 400 con campo
		_resetRateLimits();
		const debil = await post('/recovery/reset', { token, new_password: 'corta' });
		expect(debil.status).toBe(400);
		// feliz
		_resetRateLimits();
		const ok = await post('/recovery/reset', { token, new_password: 'Nueva1234!' });
		expect(ok.status).toBe(200);
		expect(ok.body).toEqual({ reset: true });
		// reuso → 400 mismo mensaje que inválido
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
		// sesiones previas revocadas
		const vieja = await cli.llamar('/auth/me');
		expect(vieja.status).toBe(401);
		// login con la clave nueva funciona
		_resetRateLimits();
		const login = await post('/login', { identifier: u.username, password: 'Nueva1234!' });
		expect(login.status).toBe(200);
		expect(cookieDe(login)).toMatch(/posta_sid=/);
	});

	test('token vencido da 400', async () => {
		_resetRateLimits();
		const s = sufijo();
		const u = await registrar(`ven${s}`);
		_resetRateLimits();
		const espia = espiarToken();
		try {
			await post('/recovery/request', { email: u.email });
		} finally {
			espia.soltar();
		}
		const token = espia.tokens[0]!;
		fijarReloj(() => Date.now() + 61 * 60 * 1000);
		try {
			_resetRateLimits();
			const r = await post('/recovery/reset', { token, new_password: 'Nueva1234!' });
			expect(r.status).toBe(400);
		} finally {
			restablecerReloj();
		}
	});
});
