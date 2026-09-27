// TYPE: Functional
// ROLE: Endpoint POST /login de auth.
// RESPONSIBILITY: Abrir sesión (201 {token,user_id,username} + cookie refresh).
// MAIN OPERATION: loginHandler abre sesión access 15 min + refresh 30d (la ruta la pone routes.ts).

import type { Context } from 'hono';
import * as v from 'valibot';
import { setRefreshCookie, ipDe } from '../guard.ts';
import { LoginInput } from '../contracts/login.ts';
import { abrirSesion } from '../services/login.ts';

// Abre sesión access 15 min + refresh 30d en cookie; 201 {token,user_id,username}.
export async function loginHandler(c: Context): Promise<Response> {
	const input = c.req.valid('json' as never) as v.InferOutput<typeof LoginInput>;
	const out = await abrirSesion(
		input.identity,
		input.password,
		c.req.header('user-agent') ?? '',
		ipDe(c)
	);
	c.header('Set-Cookie', setRefreshCookie(out.refreshRaw));
	return c.json({ token: out.token, user_id: out.userId, username: out.username }, 201);
}
