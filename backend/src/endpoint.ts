// TYPE: Functional
// ROLE: La única manera de crear endpoints: contrato + función anónima.
// RESPONSIBILITY: Traducir un Contrato de posta-shared a middlewares de Hono
// (validación, acceso, límite, caché) y montar la ruta sin boilerplate.
// MAIN OPERATION: endpoint(app, contrato, fn) monta método+path con todo aplicado.

import type { Context, Hono } from 'hono';
import { handler } from './utils/handlers.ts';
import { exigirOrigen, requerirRol, requerirSesion, usuarioDe, type AuthUser } from './modules/auth/guard.ts';
import { limitar } from './modules/auth/services/limites.ts';
import type { Contrato } from 'posta-shared';

// Lo que recibe la función anónima: entradas validadas + usuario (null en public).
export type Ctx<P = never, Q = never, B = never> = {
	params: P;
	query: Q;
	body: B;
	user: AuthUser | null;
};

// Lo que devuelve: dato directo (2xx con el código del contrato) o forma
// explícita con estado/encabezados (201+Location, 204, etc.).
export type Sale<T = unknown> = T | { status: number; body?: T; headers?: Record<string, string> };

// Propósito: montar un endpoint entero desde su contrato.
// Decide: validación params/query/body del contrato, middlewares por access
// (public: nada; session: sesión (+origen en escrituras); private: admin),
// política de límite `rate` y `cache`. Efecto: registra método+path en app.
export function endpoint<P, Q, B, T>(
	app: Hono,
	contrato: Contrato,
	fn: (ctx: Ctx<P, Q, B>, c: Context) => Sale<T> | Promise<Sale<T>>
): void {
	const I = (contrato as { I?: { params?: never; query?: never; body?: never } }).I ?? {};
	const pasos: Array<(c: Context, next: () => Promise<void>) => Promise<Response | void>> = [];
	// Origen solo en escrituras con sesión (misma regla que routes.ts).
	if (contrato.access !== 'public' && contrato.method !== 'GET' && contrato.method !== 'HEAD') pasos.push(exigirOrigen);
	if (contrato.access === 'session' || contrato.access === 'private') pasos.push(requerirSesion);
	if (contrato.access === 'private') pasos.push(requerirRol('admin'));
	if (contrato.rate) pasos.push(limitar(contrato.rate as Parameters<typeof limitar>[0]));
	const validadores = handler({
		...(I.params ? { params: I.params } : {}),
		...(I.query ? { query: I.query } : {}),
		...(I.body ? { body: I.body } : {}),
		handler: async (c: Context, datos: { params?: P; query?: Q; body?: B }) => {
			let user: AuthUser | null = null;
			if (contrato.access !== 'public') {
				try {
					user = usuarioDe(c);
				} catch {
					user = null;
				}
			}
			const sale = await fn(
				{ params: (datos.params ?? {}) as P, query: (datos.query ?? {}) as Q, body: (datos.body ?? {}) as B, user },
				c
			);
			if (contrato.cache) c.header('Cache-Control', contrato.cache);
			if (sale !== null && typeof sale === 'object' && 'status' in (sale as Record<string, unknown>)) {
				const s = sale as { status: number; body?: T; headers?: Record<string, string> };
				if (s.headers) for (const [k, v] of Object.entries(s.headers)) c.header(k, v);
				if (s.status === 204 || s.body === undefined) return c.body(null, s.status as 204);
				return c.json(s.body, s.status as 200);
			}
			const codigo = (contrato.codes.find((x) => x >= 200 && x < 300) ?? 200) as 200;
			return c.json(sale as T, codigo);
		}
	});
	pasos.push(...(validadores as unknown as never[]));
	const metodo = contrato.method.toLowerCase() as 'get' | 'post' | 'patch' | 'put' | 'delete';
	(app as unknown as Record<string, (...a: unknown[]) => void>)[metodo](contrato.path, ...pasos);
}
