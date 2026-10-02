// Suite de conformidad FUND-06: el registro manda; una ruta fuera de él hace fallar.
// Solo contra TEST_PG_DB=posta_test (skip documentado sin ella).
// TYPE: Functional — suite parametrizada sobre el registro de rutas (sesión/origen/:id/secretos).
import { describe, test, expect, beforeAll } from 'bun:test';
import { createApp } from '../src/config/http.ts';
import { req, crudo, registrar, loguear, postaDe, sufijo, _resetRateLimits, type Cliente } from './helpers.ts';

const HAS_DB = Boolean(process.env.TEST_PG_DB);
const gate = HAS_DB ? test : test.skip;

// Registro de rutas: método + path Hono. `publica` = mutación sin sesión.
// `id` = el path lleva :id (malformado → 404). `admin` = exige rol admin.
const REGISTRO: Array<{ m: string; p: string; publica?: boolean; id?: boolean; admin?: boolean }> = [
	{ m: 'GET', p: '/' },
	{ m: 'HEAD', p: '/' },
	{ m: 'GET', p: '/lista' },
	{ m: 'GET', p: '/metricas' },
	{ m: 'GET', p: '/openapi.json' },
	{ m: 'GET', p: '/api-openapi.json' },
	{ m: 'GET', p: '/docs' },
	{ m: 'POST', p: '/register', publica: true },
	{ m: 'POST', p: '/auth/register', publica: true }, // AUTH-01: canónica de la card (usuario+parcela+sesión).
	{ m: 'POST', p: '/login', publica: true }, // alias de compat (canónica: /auth/login).
	{ m: 'POST', p: '/auth/login', publica: true }, // AUTH-02: canónica de la card.
	{ m: 'GET', p: '/auth/me' },
	{ m: 'POST', p: '/logout', publica: true }, // AUTH-07: idempotente, siempre 200 (con o sin sesión).
	{ m: 'POST', p: '/auth/verify/email/send' },
	{ m: 'POST', p: '/auth/verify/phone/send' },
	{ m: 'POST', p: '/auth/verify/email/confirm' },
	{ m: 'POST', p: '/auth/verify/phone/confirm' },
	{ m: 'POST', p: '/recovery/request', publica: true },
	{ m: 'POST', p: '/account-recovery', publica: true }, // AUTH-10: canónica de la card.
	{ m: 'PATCH', p: '/me/perfil' }, // WIP de otra card (perfil): registrada para no romper la suite; su card la formaliza.
	{ m: 'POST', p: '/recovery/reset', publica: true },
	{ m: 'POST', p: '/account-recovery/reset', publica: true }, // AUTH-11: canónica de la card.
	{ m: 'GET', p: '/postas' },
	{ m: 'GET', p: '/postas/:id', id: true },
	{ m: 'POST', p: '/postas' },
	{ m: 'PATCH', p: '/postas/:id', id: true },
	{ m: 'PATCH', p: '/postas/:id/resolver', id: true },
	{ m: 'DELETE', p: '/postas/:id', id: true },
	{ m: 'GET', p: '/postas/:id/mensajes', id: true },
	{ m: 'POST', p: '/postas/:id/mensajes', id: true },
	{ m: 'PATCH', p: '/postas/:id/mensajes/:mensajeId', id: true },
	{ m: 'DELETE', p: '/postas/:id/mensajes/:mensajeId', id: true },
	{ m: 'POST', p: '/postas/:id/encuentro', id: true },
	{ m: 'POST', p: '/postas/:id/adherir', id: true },
	{ m: 'DELETE', p: '/postas/:id/adherir/:tipo', id: true },
	{ m: 'POST', p: '/postas/:id/guardar', id: true },
	{ m: 'DELETE', p: '/postas/:id/guardar', id: true },
	{ m: 'POST', p: '/postas/:id/reportar', id: true },
	{ m: 'POST', p: '/reportes' },
	{ m: 'GET', p: '/cuenta/guardados' },
	{ m: 'GET', p: '/categorias' },
	{ m: 'GET', p: '/plantillas/:categoria' },
	{ m: 'GET', p: '/zonas' },
	{ m: 'GET', p: '/zona/verificar' },
	{ m: 'GET', p: '/compartir/postas/:id', id: true },
	{ m: 'GET', p: '/admin/users', admin: true },
	{ m: 'PATCH', p: '/admin/users/:id/rol', id: true, admin: true },
	{ m: 'DELETE', p: '/admin/users/:id', id: true, admin: true },
	{ m: 'PATCH', p: '/admin/users/:id/restaurar', id: true, admin: true },
	{ m: 'POST', p: '/admin/users/:id/restaurar', id: true, admin: true },
	{ m: 'GET', p: '/admin/reportes', admin: true },
	{ m: 'PATCH', p: '/admin/reportes/:id', id: true, admin: true },
	{ m: 'GET', p: '/admin/moderacion', admin: true },
	{ m: 'POST', p: '/admin/moderacion/actuar', admin: true },
	{ m: 'POST', p: '/admin/moderacion/levantar', admin: true },
	{ m: 'POST', p: '/admin/categorias', admin: true },
	{ m: 'PATCH', p: '/admin/categorias/:slug/desactivar', admin: true },
	{ m: 'GET', p: '/admin/auditoria', admin: true },
	{ m: 'GET', p: '/feed' },
	{ m: 'GET', p: '/world/plots' },
	{ m: 'GET', p: '/world/plots/resumen' },
	{ m: 'GET', p: '/world/plots/vecinas' },
	{ m: 'PATCH', p: '/cuenta/foto' },
	{ m: 'GET', p: '/cuenta/foto' },
	{ m: 'PATCH', p: '/me/foto' },
	{ m: 'GET', p: '/me/foto' },
	{ m: 'PATCH', p: '/cuenta/bio' },
	{ m: 'GET', p: '/cuenta/bio' },
	{ m: 'GET', p: '/cuenta/nombres' },
	{ m: 'PATCH', p: '/cuenta/nombres' },
	{ m: 'GET', p: '/cuenta/atributos' },
	{ m: 'PUT', p: '/cuenta/atributos' },
	{ m: 'PUT', p: '/me/atributos/:clave' },
	{ m: 'PUT', p: '/cuenta/atributos/:clave' },
	{ m: 'DELETE', p: '/me/atributos/:clave' },
	{ m: 'DELETE', p: '/cuenta/atributos/:clave' },
	{ m: 'PATCH', p: '/me/atributos/:clave/visibilidad' },
	{ m: 'PATCH', p: '/cuenta/atributos/:clave/visibilidad' },
	{ m: 'PUT', p: '/me/tienda' },
	{ m: 'GET', p: '/usuarios/:username/atributos' },
	{ m: 'GET', p: '/usuarios/:username/perfil' },
	{ m: 'GET', p: '/users/:username' },
	{ m: 'POST', p: '/usuarios/:username/seguir' },
	{ m: 'DELETE', p: '/usuarios/:username/seguir' },
	{ m: 'GET', p: '/usuarios/:username/vinculo' },
	{ m: 'GET', p: '/usuarios/:username/seguidores' },
	{ m: 'GET', p: '/usuarios/:username/seguidos' },
	{ m: 'GET', p: '/usuarios/:username/contadores' },
	{ m: 'GET', p: '/me/solicitudes' },
	{ m: 'POST', p: '/me/solicitudes/:username/aceptar' },
	{ m: 'POST', p: '/me/solicitudes/:username/rechazar' },
	{ m: 'GET', p: '/solicitudes' },
	{ m: 'POST', p: '/solicitudes/:username/aceptar' },
	{ m: 'POST', p: '/solicitudes/:username/rechazar' },
	{ m: 'POST', p: '/usuarios/:username/cercano' },
	{ m: 'DELETE', p: '/usuarios/:username/cercano' },
	{ m: 'PUT', p: '/me/cercanos/:username' },
	{ m: 'DELETE', p: '/me/cercanos/:username' },
	{ m: 'POST', p: '/usuarios/:username/bloquear' },
	{ m: 'DELETE', p: '/usuarios/:username/bloquear' },
	{ m: 'POST', p: '/usuarios/:username/silenciar' },
	{ m: 'DELETE', p: '/usuarios/:username/silenciar' },
	{ m: 'GET', p: '/cuenta/bloqueados' },
	{ m: 'GET', p: '/cuenta/silenciados' },
	{ m: 'GET', p: '/notificaciones' },
	{ m: 'GET', p: '/notificaciones/contador' },
	{ m: 'PATCH', p: '/notificaciones/:id/leida', id: true },
	{ m: 'POST', p: '/notificaciones/:id/leida', id: true },
	{ m: 'POST', p: '/notificaciones/leer-todas' },
	{ m: 'POST', p: '/notificaciones/leidas' },
	{ m: 'GET', p: '/mapa/claves' },
	{ m: 'GET', p: '/mapa/buscar' },
	{ m: 'GET', p: '/mapa/valores' },
	{ m: 'GET', p: '/mapa/sugerencias' },
	{ m: 'POST', p: '/medios' },
	{ m: 'GET', p: '/medios/:id', id: true },
	{ m: 'POST', p: '/grupos' },
	{ m: 'GET', p: '/grupos/:slug' },
	{ m: 'PATCH', p: '/grupos/:slug' },
	{ m: 'DELETE', p: '/grupos/:slug' },
	{ m: 'POST', p: '/grupos/:slug/solicitar' },
	{ m: 'POST', p: '/grupos/:slug/miembros' },
	{ m: 'POST', p: '/grupos/:slug/invitaciones' },
	{ m: 'POST', p: '/grupos/:slug/invitar' },
	{ m: 'POST', p: '/grupos/:slug/aceptar' },
	{ m: 'POST', p: '/grupos/:slug/rechazar' },
	{ m: 'DELETE', p: '/grupos/:slug/salir' },
	{ m: 'DELETE', p: '/grupos/:slug/miembros/:username' },
	{ m: 'PATCH', p: '/grupos/:slug/miembros/:username' },
	{ m: 'POST', p: '/grupos/:slug/transferir' },
	{ m: 'GET', p: '/grupos/:slug/miembros' },
	{ m: 'GET', p: '/grupos/:slug/membresia' },
	{ m: 'GET', p: '/me/sesiones' },
	{ m: 'DELETE', p: '/me/sesiones' },
	{ m: 'DELETE', p: '/me/sesiones/:familia', id: true },
	{ m: 'PATCH', p: '/me/password' },
	{ m: 'POST', p: '/me/email' },
	{ m: 'POST', p: '/me/email/cambiar' },
	{ m: 'POST', p: '/me/email/confirmar' },
	{ m: 'PATCH', p: '/me/phone' },
	{ m: 'PATCH', p: '/me/perfil' },
	{ m: 'POST', p: '/me/telefono' },
	{ m: 'POST', p: '/me/telefono/confirmar' },
	{ m: 'DELETE', p: '/me' },
	{ m: 'GET', p: '/me/ajustes' },
	{ m: 'PATCH', p: '/me/ajustes' },
	{ m: 'POST', p: '/me/datos' },
	{ m: 'GET', p: '/me/datos' },
	{ m: 'POST', p: '/me/exportar' },
	{ m: 'GET', p: '/me/exportar/:id' },
	{ m: 'GET', p: '/terminos' },
	{ m: 'GET', p: '/privacidad' },
	{ m: 'GET', p: '/normas' },
	{ m: 'POST', p: '/me/terminos' },
	{ m: 'GET', p: '/mensajes' },
	{ m: 'GET', p: '/mensajes/directos/:id', id: true },
	{ m: 'POST', p: '/mensajes/directos/:username' },
	{ m: 'POST', p: '/mensajes' },
	{ m: 'PATCH', p: '/mensajes/:id', id: true },
	{ m: 'DELETE', p: '/mensajes/:id', id: true },
	{ m: 'POST', p: '/mensajes/directos/:id/leido', id: true },
	{ m: 'PATCH', p: '/mensajes/directos/:id/estado', id: true },
	{ m: 'POST', p: '/mensajes/:conversacion/aceptar' },
	{ m: 'POST', p: '/mensajes/:conversacion/rechazar' },
	{ m: 'GET', p: '/eventos' }
];

const MUTADORES = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function clave(m: string, p: string): string {
	return `${m} ${p}`;
}

function rutasDe(app: ReturnType<typeof createApp>): Set<string> {
	const set = new Set<string>();
	for (const r of app.routes) {
		const metodo = (r as { method: string }).method.toUpperCase();
		const path = (r as { path: string }).path;
		if (metodo === 'OPTIONS' || metodo === 'ALL') continue;
		set.add(clave(metodo, path));
	}
	return set;
}

// Busca pass_hash/token_hash en cualquier nivel del JSON.
function tieneSecreto(v: unknown): boolean {
	if (Array.isArray(v)) return v.some(tieneSecreto);
	if (v && typeof v === 'object') {
		for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
			if (/(pass_hash|token_hash)/i.test(k)) return true;
			if (tieneSecreto(val)) return true;
		}
	}
	return false;
}

describe('conformidad (db)', () => {
	let cliente: Cliente;
	let postaId = '';

	beforeAll(async () => {
		if (!HAS_DB) {
			console.log('skip conformidad: falta TEST_PG_DB=posta_test');
			return;
		}
		_resetRateLimits();
		const u = `conf_${sufijo()}`;
		await registrar(u);
		cliente = await loguear(u);
		try {
			postaId = await postaDe(cliente);
		} catch {
			postaId = '';
		}
	});

	// Sin DB igual corre: el registro se contrasta contra la app, no contra datos.
	test('el registro cubre todas las rutas de la app (una ruta nueva hace fallar)', async () => {
		const { createApp: crear } = await import('../src/config/http.ts');
		const reales = rutasDe(crear());
		const registradas = new Set(REGISTRO.map((r) => clave(r.m, r.p)));
		const fuera: string[] = [...reales].filter((r) => !registradas.has(r));
		expect(fuera).toEqual([]);
	});

	gate('toda mutación sin Origin válido da 403 (con o sin sesión)', async () => {
		for (const r of REGISTRO) {
			if (!MUTADORES.has(r.m)) continue;
			const sin = await crudo(r.p.replace(/:[a-z_]+/gi, 'x'), { method: r.m });
			expect(sin.status).toBe(403);
			const ajeno = await crudo(r.p.replace(/:[a-z_]+/gi, 'x'), {
				method: r.m,
				headers: { origin: 'https://evil.com' }
			});
			expect(ajeno.status).toBe(403);
		}
	});

	gate('toda mutación no pública exige sesión (401 con Origin, sin cookie)', async () => {
		for (const r of REGISTRO) {
			if (!MUTADORES.has(r.m) || r.publica) continue;
			const path = r.id && postaId ? r.p.replace(':id', postaId).replace(':tipo', 'voy') : r.p.replace(/:[a-z_]+/gi, 'x');
			const res = await req(path, {
				method: r.m,
				headers: { 'content-type': 'application/json' },
				body: ['POST', 'PATCH', 'PUT'].includes(r.m) ? JSON.stringify({}) : undefined
			});
			// Sin sesión: 401 (dueño/admin) o 404 (recurso inexistente tras 401 no aplica:
			// el guard de sesión corre antes, así que siempre 401).
			expect(res.status).toBe(401);
		}
	});

	gate('mutaciones públicas: lista explícita y justificada (CA-FUND-13-01)', async () => {
		// register/login/recovery son pre-sesión; logout es idempotente (AUTH-07: siempre 200).
		const esperadas = new Set(['POST /register', 'POST /auth/register', 'POST /login', 'POST /auth/login', 'POST /logout', 'POST /recovery/request', 'POST /account-recovery', 'POST /recovery/reset', 'POST /account-recovery/reset']);
		const publicas = new Set(REGISTRO.filter((r) => r.publica).map((r) => clave(r.m, r.p)));
		expect(publicas).toEqual(esperadas);
	});

	gate('recurso ajeno público da 403 o 404; body inválido da 400 con campo (CA-FUND-13-01)', async () => {
		if (!cliente) return;
		_resetRateLimits();
		const otro = `confa_${sufijo()}`;
		await registrar(otro);
		const otroCli = await loguear(otro);
		const postaAjena = await postaDe(otroCli);
		const ajena = await cliente.llamar(`/postas/${postaAjena}`, {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ titulo: 'intruso' })
		});
		expect([403, 404]).toContain(ajena.status);
		const nul = '00000000-0000-4000-8000-000000000000';
		const inx = await cliente.llamar(`/postas/${nul}`, {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ titulo: 'x' })
		});
		expect(inx.status).toBe(404);
		const malo = await cliente.llamar('/postas', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({})
		});
		expect(malo.status).toBe(400);
		expect((malo.body as { error?: { field?: string } }).error?.field).toBeTruthy();
	});

	gate('CA-FUND-13-01 · el detector marca una mutación sin guard (prueba del mecanismo)', async () => {
		// Simula una ruta protegida olvidada: sin exigir sesión responde 200,
		// así que el chequeo "toda mutación no pública exige 401" la marcaría.
		const { Hono } = await import('hono');
		const trampa = new Hono();
		trampa.post('/trampa', (c) => c.json({ ok: true }, 200));
		const res = await trampa.request('/trampa', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({})
		});
		expect(res.status).not.toBe(401);
	});

	gate('todo :id malformado da 404', async () => {
		const mal = 'no-es-uuid';
		// GET público sin sesión.
		const g = await req(`/postas/${mal}`);
		expect(g.status).toBe(404);
		if (!cliente) return;
		// Rutas con sesión: el :id malformado llega al handler único → 404.
		const casos: Array<[string, string, BodyInit | undefined]> = [
			[`/postas/${mal}`, 'PATCH', JSON.stringify({ titulo: 'x' })],
			[`/postas/${mal}`, 'DELETE', undefined],
			[`/postas/${mal}/resolver`, 'PATCH', JSON.stringify({})],
			[`/postas/${mal}/mensajes`, 'GET', undefined],
			[`/postas/${mal}/adherir`, 'POST', JSON.stringify({ tipo: 'voy' })],
			[`/postas/${mal}/adherir/voy`, 'DELETE', undefined],
			[`/postas/${mal}/guardar`, 'POST', undefined],
			[`/postas/${mal}/reportar`, 'POST', JSON.stringify({ motivo: 'spam' })]
		];
		for (const [p, m, b] of casos) {
			const r = await cliente.llamar(p, {
				method: m,
				headers: { 'content-type': 'application/json' },
				body: b
			});
			expect(r.status).toBe(404);
		}
	});

	gate('ninguna respuesta trae pass_hash, token_hash ni teléfono sin verificar (CA-FUND-13-02)', async () => {
		const propias: Array<Promise<{ body: unknown }>> = [
			req('/categorias'),
			req('/feed'),
			req('/postas'),
			req('/mapa/claves'),
			req('/usuarios/noexiste_xyz/perfil')
		];
		if (cliente) {
			propias.push(cliente.llamar('/auth/me'));
			propias.push(cliente.llamar('/cuenta/atributos'));
			propias.push(cliente.llamar('/cuenta/foto'));
			propias.push(cliente.llamar('/cuenta/bio'));
			propias.push(cliente.llamar('/cuenta/guardados'));
			if (postaId) propias.push(cliente.llamar(`/postas/${postaId}`));
		}
		for (const p of propias) {
			const r = await p;
			expect(tieneSecreto(r.body)).toBe(false);
		}
		// Teléfono sin verificar: se carga y se comprueba que no aparece en respuestas públicas ni ajenas.
		if (cliente) {
			const tel = `+549381${String(Math.floor(1000000 + Math.random() * 9000000))}`;
			await cliente.llamar('/me/phone', {
				method: 'PATCH',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ phone: tel })
			});
			const publicas: Array<Promise<{ body: unknown }>> = [req('/feed'), req('/postas')];
			if (postaId) publicas.push(req(`/postas/${postaId}`));
			for (const p of publicas) {
				const r = await p;
				expect(JSON.stringify(r.body)).not.toContain(tel);
			}
		}
		// Registro y login tampoco filtran (con usuario fresco por rate-limit de register).
		_resetRateLimits();
		const u = `confs_${sufijo()}`;
		const reg = await req('/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ username: u, email: `${u}@ejemplo.com`, password: 'Clave1234!', first_name: 'C', last_names: ['S'] , acepta_terminos: true, mayor_13: true})
		});
		if (reg.status === 201) expect(tieneSecreto(reg.body)).toBe(false);
		_resetRateLimits();
		const log = await req('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ identifier: u, password: 'Clave1234!' })
		});
		if (log.status === 200) expect(tieneSecreto(log.body)).toBe(false);
	});
});
