// TYPE: Functional
// ROLE: Ayudas compartidas de los tests HTTP del backend.
// RESPONSIBILITY: Exponer req/registrar/loguear/postaDe únicos contra la app real.
// MAIN OPERATION: req pega a createApp con Origin válido; loguear devuelve cliente con cookie posta_sid.
import { createApp } from '../src/app.ts';
import { _resetRateLimits } from '../src/api/middleware/limits.ts';

// Corre contra TEST_PG_DB=posta_test; sin ella los tests con DB se saltean.
export const HAS_DB = Boolean(process.env.TEST_PG_DB);
export const ORIGEN = 'http://localhost:1420';
export const CLAVE = 'Clave1234!';

const app = createApp();

export type Resp = {
	status: number;
	body: unknown;
	headers: Headers;
};

const cuerpo = (res: Response): Promise<unknown> => {
	return res.json().catch(() => null);
};

// Único req(): Origin válido por defecto, JSON parseado sin tirar.
export const req = async (path: string, init: RequestInit = {}): Promise<Resp> => {
	const res = await app.request(path, {
		...init,
		headers: { origin: ORIGEN, ...((init.headers as Record<string, string>) ?? {}) }
	});
	return { status: res.status, body: await cuerpo(res), headers: res.headers };
};

// Crudo: como req() pero sin Origin por defecto (para probar exigirOrigen).
export const crudo = async (path: string, init: RequestInit = {}): Promise<Resp> => {
	const res = await app.request(path, init);
	return { status: res.status, body: await cuerpo(res), headers: res.headers };
};

export const cookieDe = (r: { headers: Headers }): string => {
	return r.headers.get('set-cookie')?.split(';')[0] ?? '';
};

export const sufijo = (): string => {
	return Math.random().toString(36).slice(2, 8);
};

export { _resetRateLimits };
export const registrar = async (
	username: string,
	opts?: { email?: string; password?: string; tipo_cuenta?: string }
): Promise<{ username: string; email: string; password: string; user_id: string }> => {
	const email = opts?.email ?? `${username}@ejemplo.com`;
	const password = opts?.password ?? CLAVE;
	const r = await req('/register', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({
			username,
			email,
			password,
			first_name: 'Test',
			last_names: ['Helper'],
			acepta_terminos: true,
			mayor_13: true,
			...(opts?.tipo_cuenta ? { tipo_cuenta: opts.tipo_cuenta } : {})
		})
	});
	if (r.status !== 201) throw new Error(`registrar ${username} → ${r.status}: ${JSON.stringify(r.body)}`);
	return { username, email, password, user_id: (r.body as { user_id: string }).user_id };
};

export type Cliente = {
	username: string;
	cookie: string;
	user_id: string;
	// Llama con cookie + Origin ya puestos (headers extra los pisan si hace falta).
	llamar(path: string, init?: RequestInit): Promise<Resp>;
};

// Loguea y devuelve un cliente con la cookie posta_sid (resetea rate-limit antes).
export const loguear = async (username: string, password: string = CLAVE): Promise<Cliente> => {
	_resetRateLimits();
	const r = await req('/login', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ identifier: username, password })
	});
	if (r.status !== 200) throw new Error(`loguear ${username} → ${r.status}: ${JSON.stringify(r.body)}`);
	const cookie = cookieDe(r);
	const user_id = (r.body as { user_id: string }).user_id;
	return {
		username,
		cookie,
		user_id,
		llamar(path: string, init: RequestInit = {}) {
			return req(path, {
				...init,
				headers: { cookie, ...(init.headers as Record<string, string> | undefined) }
			});
		}
	};
};

// Publica una posta como el cliente dado y devuelve su id.
export const postaDe = async (
	cliente: Pick<Cliente, 'llamar'>,
	opts?: { categoria?: string; titulo?: string; extra?: Record<string, unknown> }
): Promise<string> => {
	const r = await cliente.llamar('/postas', {
		method: 'POST',
		headers: { 'content-type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
		body: JSON.stringify({
			categoria: opts?.categoria ?? 'propuesta',
			titulo: opts?.titulo ?? `Posta ${sufijo()}`,
			...(opts?.extra ?? {})
		})
	});
	if (r.status !== 201) throw new Error(`postaDe → ${r.status}: ${JSON.stringify(r.body)}`);
	return (r.body as { id: string }).id;
};
