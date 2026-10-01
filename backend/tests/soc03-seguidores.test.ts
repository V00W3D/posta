// TYPE: Functional
// ROLE: Tests SOC-03: listas, contadores y solicitudes de seguimiento.
// RESPONSIBILITY: Verificar paginación, conteos, exclusión de bloqueados y privacidad.
// MAIN OPERATION: vinculos aceptados entre usuarios de prueba vía seguir/bloquear.
import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, registrar, req, sufijo } from './helpers.ts';

const hayDb = HAS_DB;

describe('SOC-03 seguidores/seguidos', () => {
	test('paginación y contador correcto', async () => {
		if (!hayDb) return;
		const s = sufijo();
		const a = await registrar(`soc3a${s}`);
		const b = await registrar(`soc3b${s}`);
		const c = await registrar(`soc3c${s}`);
		const ca = await loguear(a.username);
		await ca.llamar(`/usuarios/${b.username}/seguir`, { method: 'POST' });
		await ca.llamar(`/usuarios/${c.username}/seguir`, { method: 'POST' });
		const cont = await req(`/usuarios/${a.username}/contadores`);
		expect(cont.status).toBe(200);
		expect(cont.body).toMatchObject({ seguidores: 0, seguidos: 2 });
		const seg = await req(`/usuarios/${a.username}/seguidos?limit=1&offset=1`);
		expect(seg.status).toBe(200);
		expect((seg.body as unknown[]).length).toBe(1);
		expect(seg.headers.get('X-Total-Count')).toBe('2');
		expect(seg.headers.get('X-Has-More')).toBe('false');
		const fans = await req(`/usuarios/${b.username}/seguidores`);
		expect((fans.body as Array<{ username: string }>).map((f) => f.username)).toContain(a.username);
	});

	test('bloqueados excluidos de las listas', async () => {
		if (!hayDb) return;
		const s = sufijo();
		const a = await registrar(`soc3d${s}`);
		const b = await registrar(`soc3e${s}`);
		const v = await registrar(`soc3v${s}`);
		const ca = await loguear(a.username);
		const cb = await loguear(b.username);
		const cv = await loguear(v.username);
		await ca.llamar(`/usuarios/${v.username}/seguir`, { method: 'POST' });
		await cb.llamar(`/usuarios/${v.username}/seguir`, { method: 'POST' });
		await cv.llamar(`/usuarios/${a.username}/bloquear`, { method: 'POST' });
		const lista = await cv.llamar(`/usuarios/${v.username}/seguidores`);
		expect(lista.status).toBe(200);
		const nombres = (lista.body as Array<{ username: string }>).map((f) => f.username);
		expect(nombres).toContain(b.username);
		expect(nombres).not.toContain(a.username);
	});

	test('cuenta privada no muestra listas a un desconocido', async () => {
		if (!hayDb) return;
		const s = sufijo();
		const p = await registrar(`soc3p${s}`);
		const x = await registrar(`soc3x${s}`);
		const cx = await loguear(x.username);
		// Marca el perfil como privado directo en la base (PRIV-02 aún no expone ajuste).
		const { orm } = await import('../src/config/pgsql.ts');
		const { users } = await import('../src/schema.ts');
		const { eq } = await import('drizzle-orm');
		await orm().update(users).set({ visibilidad: 'privado' }).where(eq(users.id, p.user_id));
		const r1 = await cx.llamar(`/usuarios/${p.username}/seguidores`);
		expect(r1.status).toBe(404);
		const r2 = await cx.llamar(`/usuarios/${p.username}/contadores`);
		expect(r2.status).toBe(404);
	});

	test('solicitudes: forma estable vacía sin PRIV-02', async () => {
		if (!hayDb) return;
		const s = sufijo();
		const a = await registrar(`soc3s${s}`);
		const ca = await loguear(a.username);
		const r = await ca.llamar('/solicitudes');
		expect(r.status).toBe(200);
		expect(r.body).toMatchObject({ estado: 'aceptado', pendientes: [] });
	});

	test('CA-SOC-03-01: aceptar y rechazar actualizan el vínculo (canónica /me + alias, 404 ajena, aviso)', async () => {
		if (!hayDb) return;
		const s = sufijo();
		const priv = await registrar(`s3p${s}`);
		const a = await registrar(`s3a${s}`);
		const b = await registrar(`s3b${s}`);
		const otro = await registrar(`s3o${s}`);
		const cliPriv = await loguear(priv.username);
		const cliA = await loguear(a.username);
		const cliB = await loguear(b.username);
		const cliOtro = await loguear(otro.username);
		const aj = await cliPriv.llamar('/me/ajustes', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cuenta_privada: true }) });
		expect(aj.status).toBe(200);
		await cliA.llamar(`/usuarios/${priv.username}/seguir`, { method: 'POST' });
		await cliB.llamar(`/usuarios/${priv.username}/seguir`, { method: 'POST' });
		// Lista canónica y alias coinciden.
		const solMe = await cliPriv.llamar('/me/solicitudes');
		const solAlias = await cliPriv.llamar('/solicitudes');
		expect(solMe.status).toBe(200);
		expect(JSON.stringify(solMe.body)).toContain(a.username);
		expect(JSON.stringify(solMe.body)).toContain(b.username);
		expect(solAlias.body).toEqual(solMe.body);
		// Solicitud ajena (de un tercero): 404 idéntico a inexistente.
		const ajena = await cliOtro.llamar(`/me/solicitudes/${a.username}/aceptar`, { method: 'POST' });
		expect(ajena.status).toBe(404);
		const no = await cliOtro.llamar('/me/solicitudes/nadieexiste12345/aceptar', { method: 'POST' });
		expect(no.status).toBe(404);
		// Aceptar (canónica) → vínculo aceptado + aviso al solicitante.
		const ac = await cliPriv.llamar(`/me/solicitudes/${a.username}/aceptar`, { method: 'POST' });
		expect(ac.status).toBe(200);
		const estA = await cliA.llamar(`/usuarios/${priv.username}/vinculo`);
		expect((estA.body as { estado: string }).estado).toBe('sigue');
		const contA = await cliA.llamar('/notificaciones/contador');
		expect((contA.body as { sin_leer: number }).sin_leer).toBeGreaterThanOrEqual(1);
		// Rechazar (alias) → vínculo borrado.
		const re = await cliPriv.llamar(`/solicitudes/${b.username}/rechazar`, { method: 'POST' });
		expect([200, 204]).toContain(re.status);
		const estB = await cliB.llamar(`/usuarios/${priv.username}/vinculo`);
		expect((estB.body as { estado: string }).estado).toBe('ninguno');
		const sol2 = await cliPriv.llamar('/me/solicitudes');
		expect(JSON.stringify(sol2.body)).not.toContain(b.username);
	});

	test('perfil trae contadores', async () => {
		if (!hayDb) return;
		const s = sufijo();
		const a = await registrar(`soc3n${s}`);
		const b = await registrar(`soc3m${s}`);
		const cb = await loguear(b.username);
		await cb.llamar(`/usuarios/${a.username}/seguir`, { method: 'POST' });
		const p = await req(`/usuarios/${a.username}/perfil`);
		expect(p.status).toBe(200);
		expect(p.body).toMatchObject({ n_seguidores: 1, n_seguidos: 0 });
	});
});
