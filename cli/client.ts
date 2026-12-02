// TYPE: Script
// ROLE: HTTP client over the public REST API for CLI and MCP (R2').
// RESPONSIBILITY: Session jar (~/.config/posta/sid), login, typed calls.
// MAIN OPERATION: login/inicio/show/publish/reply against POSTA_URL.
// DEFINES: api, login, feed, show, publish, reply.

import { join } from 'node:path';

const BASE = process.env['POSTA_URL'] ?? 'http://127.0.0.1:8081';
const ORIGIN = process.env['POSTA_ORIGIN'] ?? 'http://localhost:1420';
const JAR = join(process.env['HOME'] ?? '~', '.config', 'posta', 'sid');

/** Reads the saved session id (login first). */
const sid = async (): Promise<string> => {
	try {
		return (await Bun.file(JAR).text()).trim();
	} catch {
		throw new Error('sin sesión: corré `login` primero');
	}
};

/** Raw call with the session cookie; throws on HTTP error with the body. */
export const api = async <T>(path: string, method = 'GET', body?: unknown): Promise<T> => {
	const res = await fetch(`${BASE}${path}`, {
		method,
			headers: {
			...(body ? { 'content-type': 'application/json' } : {}),
			origin: ORIGIN,
			cookie: `posta_sid=${await sid()}`
		},
		...(body ? { body: JSON.stringify(body) } : {})
	});
	if (!res.ok) throw new Error(`${method} ${path} → ${res.status}: ${(await res.text()).slice(0, 200)}`);
	if (res.status === 204) return undefined as T;
	return (await res.json()) as T;
};

/** Login with identifier+password; saves the sid cookie value. */
export const login = async (identifier: string, password: string): Promise<void> => {
	const res = await fetch(`${BASE}/sesiones`, {
		method: 'POST',
		headers: { 'content-type': 'application/json', origin: ORIGIN },
		body: JSON.stringify({ identifier, password })
	});
	if (!res.ok) throw new Error(`login → ${res.status}: ${(await res.text()).slice(0, 200)}`);
	const set = res.headers.get('set-cookie') ?? '';
	const m = set.match(/posta_sid=([^;]+)/);
	if (!m?.[1]) throw new Error('login sin cookie de sesión');
	await Bun.write(JAR, m[1]);
};

/** Latest postas (same filters as GET /postas). */
export const feed = (query = 'limit=10'): Promise<unknown> => api(`/postas?${query}`);

/** Single posta detail. */
export const show = (id: string): Promise<unknown> => api(`/postas/${id}`);

/** Publish: builds the doc (heading + text) from canal/titulo/cuerpo. */
export const publish = (input: { canal: string; titulo: string; cuerpo: string }): Promise<{ id: string }> =>
	api('/postas', 'POST', {
		canal: input.canal,
		doc: [
			{ id: 't', type: 'heading', data: { text: input.titulo } },
			{ id: 'c', type: 'text', data: { spans: [{ text: input.cuerpo }] } }
		]
	});

/** Reply to a posta: { cuerpo }. */
export const reply = (id: string, cuerpo: string): Promise<unknown> =>
	api(`/postas/${id}/comentarios`, 'POST', { cuerpo });
