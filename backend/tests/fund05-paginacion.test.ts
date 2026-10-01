// TYPE: Functional
// ROLE: Tests CA FUND-05 (paginación común: acote a 50 y X-Has-More en última página).
// RESPONSIBILITY: Verificar limit=1000 acotado y X-Has-More falso en última página.
// MAIN OPERATION: CA-FUND-05-01 y CA-FUND-05-02 contra /feed y /notificaciones con DB.
import { describe, test, expect } from 'bun:test';
import { createApp } from '../src/config/http.ts';

const HAS_DB = Boolean(process.env.TEST_PG_DB);
const gate = HAS_DB ? test : test.skip;

async function sesion(app: ReturnType<typeof createApp>, identifier: string, password: string): Promise<string> {
	const l = await app.request('/login', {
		method: 'POST',
		headers: { 'content-type': 'application/json', origin: 'http://localhost:1420' },
		body: JSON.stringify({ identifier, password })
	});
	if (l.status !== 200) return '';
	return l.headers.get('set-cookie')?.split(';')[0] ?? '';
}

describe('FUND-05 paginación común', () => {
	const app = createApp();
	gate('CA-FUND-05-01 · limit=1000 se acota al máximo (feed ≤50)', async () => {
		const r = await app.request('/feed?limit=1000&offset=0');
		expect(r.status).toBe(200);
		expect(r.headers.get('X-Total-Count')).not.toBeNull();
		expect(r.headers.get('X-Has-More')).not.toBeNull();
		const filas = (await r.json()) as unknown[];
		expect(filas.length).toBeLessThanOrEqual(50);
	});
	gate('CA-FUND-05-02 · X-Has-More falso en la última página', async () => {
		const total = Number((await app.request('/feed?limit=1&offset=0')).headers.get('X-Total-Count') ?? '0');
		const r = await app.request(`/feed?limit=50&offset=${total}`);
		expect(r.status).toBe(200);
		expect(r.headers.get('X-Has-More')).toBe('false');
	});
	gate('CA-FUND-05-02 · seguidores y notificaciones devuelven headers', async () => {
		const r = await app.request('/usuarios/admin/seguidores?limit=20&offset=100000');
		if (r.status === 200) expect(r.headers.get('X-Has-More')).toBe('false');
		const au = process.env.SEED_ADMIN_USER ?? 'admin';
		const ap = process.env.SEED_ADMIN_PASS ?? '';
		if (!ap) return;
		const cookie = await sesion(app, au, ap);
		if (!cookie) return;
		const me = (await (await app.request('/auth/me', { headers: { cookie } })).json()) as { username?: string };
		if (me.username) {
			const s = await app.request(`/usuarios/${me.username}/seguidores?limit=20&offset=100000`);
			expect(s.status).toBe(200);
			expect(s.headers.get('X-Total-Count')).not.toBeNull();
			expect(s.headers.get('X-Has-More')).toBe('false');
		}
		const n = await app.request('/notificaciones?limit=20&offset=100000', { headers: { cookie } });
		expect(n.status).toBe(200);
		expect(n.headers.get('X-Total-Count')).not.toBeNull();
		expect(n.headers.get('X-Has-More')).toBe('false');
	});
});
