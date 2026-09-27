// TYPE: Functional
// ROLE: Endpoint POST /auth/refresh de auth.
// RESPONSIBILITY: Rotar el refresh de la cookie (200 {token} + Set-Cookie nuevo).
// MAIN OPERATION: refreshHandler rota el refresh; el reuso revoca la familia (401).

import { HTTPException } from 'hono/http-exception';
import { setRefreshCookie, refreshDeCookie, exigirOrigen } from '../guard.ts';
import { rotarRefresh } from '../services/refresh.ts';
import { crearHandler } from '../../../utils/handlers.ts';

// Rota el refresh de la cookie: access nuevo + Set-Cookie nuevo; reuso revoca la familia (401).
export const refreshHandler = crearHandler({
	handler: async (c) => {
		exigirOrigen(c);
		const crudo = refreshDeCookie(c);
		if (!crudo) throw new HTTPException(401, { message: 'Credenciales inválidas' });
		const out = await rotarRefresh(crudo, c.req.header('user-agent') ?? '');
		c.header('Set-Cookie', setRefreshCookie(out.refreshRaw));
		return c.json({ token: out.token }, 200);
	},
});
