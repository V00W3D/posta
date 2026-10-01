// TYPE: Functional
// ROLE: Tests de PRIV-02 (ajustes, solicitudes, búsqueda, visibilidad default, avisos).
// RESPONSIBILITY: Verificar GET/PATCH /me/ajustes y sus efectos reales.
// MAIN OPERATION: bun test tests/ajustes.test.ts con TEST_PG_DB=posta_test.

import { describe, test, expect } from 'bun:test';
import { HAS_DB, sufijo, registrar, loguear } from './helpers.ts';

const SOLO_DB = !HAS_DB;

describe('PRIV-02 ajustes', () => {
	test.skipIf(SOLO_DB)('GET ausente = defaults; PATCH inválido = 400 con campo', async () => {
		const s = sufijo();
		await registrar(`aj${s}`);
		const c = await loguear(`aj${s}`);
		const g = await c.llamar('/me/ajustes');
		expect(g.status).toBe(200);
		expect((g.body as Record<string, unknown>).cuenta_privada).toBe(false);
		const p = await c.llamar('/me/ajustes', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ inventado: 1 }) });
		expect(p.status).toBe(400);
		const q = await c.llamar('/me/ajustes', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mensajes_de: 'nadies' }) });
		expect(q.status).toBe(400);
	});

	test.skipIf(SOLO_DB)('cuenta privada: seguir deja pendiente; aceptar conserva seguidor', async () => {
		const s = sufijo();
		await registrar(`du${s}`);
		await registrar(`pe${s}`);
		const du = await loguear(`du${s}`);
		const pe = await loguear(`pe${s}`);
		await du.llamar('/me/ajustes', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cuenta_privada: true }) });
		const seg = await pe.llamar(`/usuarios/du${s}/seguir`, { method: 'POST' });
		expect([200, 201].includes(seg.status)).toBe(true);
		expect((seg.body as Record<string, string>).estado).toBe('pendiente');
		const sol = await du.llamar('/solicitudes');
		expect(JSON.stringify(sol.body)).toContain(`pe${s}`);
		const ac = await du.llamar(`/solicitudes/pe${s}/aceptar`, { method: 'POST' });
		expect(ac.status).toBe(200);
		// Hacerla pública conserva al seguidor aceptado.
		await du.llamar('/me/ajustes', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cuenta_privada: false }) });
		const cont = await du.llamar(`/usuarios/du${s}/contadores`);
		expect((cont.body as Record<string, number>).seguidores).toBe(1);
	});

	test.skipIf(SOLO_DB)('rechazar borra la solicitud; aparece_en_busqueda=false la saca del buscar', async () => {
		const s = sufijo();
		await registrar(`bx${s}`);
		await registrar(`by${s}`);
		const bx = await loguear(`bx${s}`);
		const by = await loguear(`by${s}`);
		await bx.llamar('/me/ajustes', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cuenta_privada: true }) });
		await by.llamar(`/usuarios/bx${s}/seguir`, { method: 'POST' });
		const rej = await bx.llamar(`/solicitudes/by${s}/rechazar`, { method: 'POST' });
		expect([204, 200].includes(rej.status)).toBe(true);
		await by.llamar('/me/ajustes', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ aparece_en_busqueda: false }) });
		const b = await bx.llamar('/mapa/buscar?q=' + encodeURIComponent(`by${s}`));
		expect(b.status).toBe(200);
		const res = (b.body as { resultados: Array<{ ocupante: string }> }).resultados;
		expect(res.some((r) => r.ocupante.toLowerCase() === `by${s}`)).toBe(false);
		// Sigue en el mapa: su parcela ocupada continúa listada en /world/plots.
		const w = await bx.llamar('/world/plots');
		expect(w.status).toBe(200);
		expect(JSON.stringify(w.body).toLowerCase()).toContain(`by${s}`);
	});

	test.skipIf(SOLO_DB)('visibilidad_default se aplica al crear; avisos=false no notifica', async () => {
		const s = sufijo();
		await registrar(`vd${s}`);
		await registrar(`vo${s}`);
		const vd = await loguear(`vd${s}`);
		const vo = await loguear(`vo${s}`);
		await vd.llamar('/me/ajustes', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ visibilidad_default: 'solo_yo', avisos: { seguidor_nuevo: false } }) });
		const p = await vd.llamar('/postas', { method: 'POST', headers: { 'content-type': 'application/json', 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ categoria: 'propuesta', titulo: `Solo yo ${s}` }) });
		expect(p.status).toBe(201);
		const id = (p.body as { id: string }).id;
		const ajena = await vo.llamar(`/postas/${id}`);
		expect(ajena.status).toBe(404);
		await vo.llamar(`/usuarios/vd${s}/seguir`, { method: 'POST' });
		const nc = await vd.llamar('/notificaciones/contador');
		expect((nc.body as { sin_leer: number }).sin_leer).toBe(0);
	});
});
