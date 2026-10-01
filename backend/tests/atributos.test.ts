// Atributos de perfil: validación compartida + contratos con DB (skip sin TEST_PG_DB).
// TYPE: Functional — tests de user_atributos (esquema compartido + endpoints con DB real).
import { describe, test, expect, beforeAll } from 'bun:test';
import { chequearAtributosSet, chequearBio, chequearFoto, normalizarClaveAtributo } from 'posta-shared';
import { req, cookieDe as cookieOf, HAS_DB, sufijo } from './helpers.ts';

describe('atributos (puro)', () => {
	test('normaliza clave: trim + minúsculas', () => {
		expect(normalizarClaveAtributo('  Guiso ')).toBe('guiso');
	});
	test('valida largo y duplicadas', () => {
		expect(() => chequearAtributosSet([{ clave: 'x', valor: 'y' }])).not.toThrow();
		expect(() => chequearAtributosSet([{ clave: '', valor: 'y' }])).toThrow();
		expect(() => chequearAtributosSet([{ clave: 'a', valor: 'b' }, { clave: ' A ', valor: 'c' }])).toThrow();
		expect(() => chequearAtributosSet(Array.from({ length: 21 }, (_, i) => ({ clave: `c${i}`, valor: 'v' })))).toThrow();
	});
	test('foto: http/https vale, resto 400; vacía borra', () => {
		expect(chequearFoto('https://ejemplo.com/yo.jpg')).toBe('https://ejemplo.com/yo.jpg');
		expect(chequearFoto('http://ejemplo.com/a.png')).toBe('http://ejemplo.com/a.png');
		expect(chequearFoto(null)).toBeNull();
		expect(chequearFoto('   ')).toBeNull();
		expect(() => chequearFoto('javascript:alert(1)')).toThrow();
		expect(() => chequearFoto('data:image/png;base64,x')).toThrow();
		expect(() => chequearFoto('/fotos/a.jpg')).toThrow();
		expect(() => chequearFoto('ftp://x.com/a.jpg')).toThrow();
		expect(() => chequearFoto(123)).toThrow();
	});
	test('bio: vacía borra, 280 vale, 281 vuela, no-string vuela', () => {
		expect(chequearBio(null)).toBeNull();
		expect(chequearBio('   ')).toBeNull();
		expect(chequearBio('Hola, vendo guiso')).toBe('Hola, vendo guiso');
		expect(chequearBio('  hola  ')).toBe('hola');
		expect(chequearBio('x'.repeat(280))).toBe('x'.repeat(280));
		expect(() => chequearBio('x'.repeat(281))).toThrow();
		expect(() => chequearBio(123)).toThrow();
	});
});

const gate = HAS_DB ? test : test.skip;
const suf = sufijo();


describe('atributos (db)', () => {
	let cookie = '';
	const U = `atr_${suf}`;
	const P = 'Clave1234!';
	gate('PUT reemplaza set; GET propio ve privados; público solo visibles', async () => {
		await req('/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: U, email: `${U}@ejemplo.com`, password: P, first_name: 'A', last_names: ['B'], acepta_terminos: true, mayor_13: true }) });
		const l = await req('/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ identifier: U, password: P }) });
		cookie = cookieOf(l);
		const auth = { 'content-type': 'application/json', cookie };
		const put = await req('/cuenta/atributos', { method: 'PUT', headers: auth, body: JSON.stringify({ atributos: [{ clave: 'Guiso', valor: 'Lentejas', visible: true }, { clave: 'Secreto', valor: 'X', visible: false }] }) });
		expect(put.status).toBe(200);
		expect((put.body as Array<{ clave: string }>)?.[0]?.clave).toBe('guiso');
		const propio = await req('/cuenta/atributos', { headers: auth });
		expect((propio.body as Array<unknown>).length).toBe(2);
		const pub = await req(`/usuarios/${U}/atributos`);
		expect((pub.body as Array<{ clave: string }>).map((a) => a.clave)).toEqual(['guiso']);
		const malo = await req('/cuenta/atributos', { method: 'PUT', headers: auth, body: JSON.stringify({ atributos: Array.from({ length: 21 }, (_, i) => ({ clave: `c${i}`, valor: 'v' })) }) });
		expect(malo.status).toBe(400);
		const sin = await req('/cuenta/atributos', { headers: { 'content-type': 'application/json' } });
		expect(sin.status).toBe(401);
	});
	gate('mapa claves/valores + plots con atributos', async () => {
		const claves = await req('/mapa/claves');
		expect(claves.status).toBe(200);
		expect((claves.body as Array<{ clave: string; terrenos: number }>).some((c) => c.clave === 'guiso' && c.terrenos >= 1)).toBe(true);
		const valores = await req('/mapa/valores?clave=Guiso');
		expect(valores.status).toBe(200);
		expect((valores.body as Array<{ valor: string }>).some((v) => v.valor === 'Lentejas')).toBe(true);
		expect((await req('/mapa/valores')).status).toBe(400);
		const plots = await req('/world/plots');
		const mio = (plots.body as Array<{ username: string; foto_url: string | null; atributos: Array<{ clave: string }> }>).find((p) => p.username === U);
		expect(mio?.atributos.map((a) => a.clave)).toEqual(['guiso']);
		expect('foto_url' in (mio as object)).toBe(true);
	});
	gate('PATCH /cuenta/foto valida y persiste; perfil público la expone', async () => {
		const auth = { 'content-type': 'application/json', cookie };
		const mala = await req('/cuenta/foto', { method: 'PATCH', headers: auth, body: JSON.stringify({ foto_url: 'javascript:alert(1)' }) });
		expect(mala.status).toBe(400);
		const ok = await req('/cuenta/foto', { method: 'PATCH', headers: auth, body: JSON.stringify({ foto_url: 'https://ejemplo.com/yo.jpg' }) });
		expect(ok.status).toBe(200);
		expect((ok.body as { foto_url: string }).foto_url).toBe('https://ejemplo.com/yo.jpg');
		const perfil = await req(`/usuarios/${U}/perfil`);
		expect(perfil.status).toBe(200);
		expect((perfil.body as { foto_url: string }).foto_url).toBe('https://ejemplo.com/yo.jpg');
		const borra = await req('/cuenta/foto', { method: 'PATCH', headers: auth, body: JSON.stringify({ foto_url: '' }) });
		expect((borra.body as { foto_url: null }).foto_url).toBeNull();
		expect((await req('/usuarios/fantasma-xyz/perfil')).status).toBe(404);
		expect((await req('/cuenta/foto', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ foto_url: 'https://x.com/a.jpg' }) })).status).toBe(401);
	});
	gate('PATCH /cuenta/bio valida y persiste; perfil y plots la exponen', async () => {
		const auth = { 'content-type': 'application/json', cookie };
		const larga = await req('/cuenta/bio', { method: 'PATCH', headers: auth, body: JSON.stringify({ bio: 'x'.repeat(281) }) });
		expect(larga.status).toBe(400);
		const mala = await req('/cuenta/bio', { method: 'PATCH', headers: auth, body: JSON.stringify({ bio: 123 }) });
		expect(mala.status).toBe(400);
		const ok = await req('/cuenta/bio', { method: 'PATCH', headers: auth, body: JSON.stringify({ bio: 'Vendo guiso los domingos' }) });
		expect(ok.status).toBe(200);
		expect((ok.body as { bio: string }).bio).toBe('Vendo guiso los domingos');
		const mia = await req('/cuenta/bio', { headers: auth });
		expect((mia.body as { bio: string }).bio).toBe('Vendo guiso los domingos');
		const perfil = await req(`/usuarios/${U}/perfil`);
		expect((perfil.body as { bio: string }).bio).toBe('Vendo guiso los domingos');
		const plots = await req('/world/plots');
		const mio = (plots.body as Array<{ username: string; bio: string | null }>).find((p) => p.username === U);
		expect(mio?.bio).toBe('Vendo guiso los domingos');
		const borra = await req('/cuenta/bio', { method: 'PATCH', headers: auth, body: JSON.stringify({ bio: '' }) });
		expect((borra.body as { bio: null }).bio).toBeNull();
		expect((await req('/cuenta/bio', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ bio: 'hola' }) })).status).toBe(401);
	});
	gate('PERF-03: fallo no borra lo anterior; 400 con índice+campo; oculto fuera de mapa', async () => {
		const auth = { 'content-type': 'application/json', cookie };
		const base = [{ clave: 'mate', valor: 'amargo', visible: true }];
		expect((await req('/cuenta/atributos', { method: 'PUT', headers: auth, body: JSON.stringify({ atributos: base }) })).status).toBe(200);
		const dup = await req('/cuenta/atributos', { method: 'PUT', headers: auth, body: JSON.stringify({ atributos: [{ clave: 'Mate', valor: 'dulce' }, { clave: ' mate ', valor: 'otro' }] }) });
		expect(dup.status).toBe(400);
		expect(JSON.stringify(dup.body)).toMatch('atributos[1].clave');
		const largo = await req('/cuenta/atributos', { method: 'PUT', headers: auth, body: JSON.stringify({ atributos: [{ clave: 'x'.repeat(31), valor: 'v' }] }) });
		expect(largo.status).toBe(400);
		expect(JSON.stringify(largo.body)).toMatch('atributos[0].clave');
		const veintiuno = await req('/cuenta/atributos', { method: 'PUT', headers: auth, body: JSON.stringify({ atributos: Array.from({ length: 21 }, (_, i) => ({ clave: `k${i}`, valor: 'v' })) }) });
		expect(veintiuno.status).toBe(400);
		const propio = await req('/cuenta/atributos', { headers: auth });
		expect((propio.body as Array<{ clave: string }>).map((a) => a.clave)).toContain('mate');
		await req('/cuenta/atributos', { method: 'PUT', headers: auth, body: JSON.stringify({ atributos: [{ clave: 'mate', valor: 'amargo', visible: true }, { clave: 'secreto2', valor: 'zzz', visible: false }] }) });
		const pub2 = await req(`/usuarios/${U}/atributos`);
		expect((pub2.body as Array<{ clave: string }>).map((a) => a.clave)).not.toContain('secreto2');
		const plots2 = await req('/world/plots');
		const mio2 = (plots2.body as Array<{ username: string; atributos: Array<{ clave: string }> }>).find((p) => p.username === U);
		expect((mio2?.atributos ?? []).map((a) => a.clave)).not.toContain('secreto2');
	});
	gate('PERF-04: claves de empresa solo con tipo_cuenta=empresa', async () => {
		const tag = `emp_${suf}_${Math.floor(Math.random() * 1e6)}`;
		const authP = { 'content-type': 'application/json', cookie };
		const per = await req('/cuenta/atributos', { method: 'PUT', headers: authP, body: JSON.stringify({ atributos: [{ clave: 'rubro', valor: 'Panadería', visible: true }] }) });
		expect(per.status).toBe(400);
		expect(JSON.stringify(per.body)).toMatch('empresa');
		await req('/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: tag, email: `${tag}@ejemplo.com`, password: 'Clave1234!', first_name: 'E', last_names: ['M'], tipo_cuenta: 'empresa', acepta_terminos: true, mayor_13: true }) });
		const le = await req('/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ identifier: tag, password: 'Clave1234!' }) });
		const ae = { 'content-type': 'application/json', cookie: cookieOf(le) };
		const ok = await req('/cuenta/atributos', { method: 'PUT', headers: ae, body: JSON.stringify({ atributos: [{ clave: 'rubro', valor: 'Panadería', visible: true }, { clave: 'direccion', valor: 'Av. Siempre Viva 123', visible: true }, { clave: 'horario', valor: '9 a 18', visible: true }, { clave: 'contacto', valor: '555-1234', visible: false }] }) });
		expect(ok.status).toBe(200);
		const pub = await req(`/usuarios/${tag}/atributos`);
		expect((pub.body as Array<{ clave: string }>).map((a) => a.clave).sort()).toEqual(['direccion', 'horario', 'rubro']);
	});
});

beforeAll(() => {
	if (!HAS_DB) console.log('skip db: falta TEST_PG_DB');
});
