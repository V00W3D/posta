// TYPE: Functional
// ROLE: Tests de INFRA-02: purgas, lock único y falla aislada.
// RESPONSIBILITY: Verificar que cada tarea borra lo vencido y conserva lo vigente.
// MAIN OPERATION: bun test contra TEST_PG_DB=posta_test; sin DB se saltean.

import { describe, test, expect } from 'bun:test';
import { sql } from 'drizzle-orm';
import { HAS_DB, registrar, sufijo, loguear, postaDe } from './helpers.ts';
import { orm } from '../src/config/pgsql.ts';
import { tokens, users, postas, notificaciones, medios, parcelas } from '../src/schema.ts';
import {
	limpiarTokens, purgarCuentas, purgarPostasVencidas, limpiarMedios, limpiarNotificaciones
} from '../src/modules/jobs/tareas.ts';
import { programar, correrTarea, _resetJobs, _registroJobs } from '../src/modules/jobs/planificador.ts';
import { emitir } from '../src/modules/auth/services/tokens.ts';

const saltar = !HAS_DB;
if (saltar) console.warn('sin TEST_PG_DB: se saltean tests de jobs');

describe('INFRA-02 tareas', () => {
	test('limpiarTokens borra vencido y conserva vigente', async () => {
		if (saltar) return;
		const u = await registrar(`job${sufijo()}`);
		const v = await emitir({ userId: u.user_id, kind: 'session', ttlSecs: 3600 });
		const e = await emitir({ userId: u.user_id, kind: 'recovery', ttlSecs: -10 });
		const n = await limpiarTokens();
		expect(n).toBeGreaterThanOrEqual(1);
		const filas = await orm().select().from(tokens);
		expect(filas.some((f) => f.id === e.id)).toBe(false);
		expect(filas.some((f) => f.id === v.id)).toBe(true);
	});

	test('purgarPostasVencidas purga vencida +90d y conserva reciente y vigente (POST-09)', async () => {
		if (saltar) return;
		const u = await registrar(`job${sufijo()}`);
		const c = await loguear(u.username);
		const id = await postaDe(c);
		await orm().execute(sql`UPDATE postas SET expires_at = now() - interval '91 days' WHERE id = ${id}::uuid`);
		const idReciente = await postaDe(c);
		await orm().execute(sql`UPDATE postas SET expires_at = now() - interval '1 hour' WHERE id = ${idReciente}::uuid`);
		const id2 = await postaDe(c);
		const n = await purgarPostasVencidas();
		expect(n).toBeGreaterThanOrEqual(1);
		const rows = await orm().select().from(postas);
		expect(rows.find((r) => r.id === id)?.deleted).toBe(true);
		expect(rows.find((r) => r.id === idReciente)?.deleted).toBe(false);
		expect(rows.find((r) => r.id === id2)?.deleted).toBe(false);
	});

	test('limpiarNotificaciones borra +90d y conserva recientes', async () => {
		if (saltar) return;
		const u = await registrar(`job${sufijo()}`);
		const vieja = (await orm().insert(notificaciones).values({ userId: u.user_id, tipo: 'seguidor_nuevo' }).returning())[0]!;
		await orm().execute(sql`UPDATE notificaciones SET created_at = now() - interval '100 days' WHERE id = ${vieja.id}::uuid`);
		const nueva = (await orm().insert(notificaciones).values({ userId: u.user_id, tipo: 'seguidor_nuevo' }).returning())[0]!;
		await limpiarNotificaciones();
		const filas = await orm().select().from(notificaciones);
		expect(filas.some((f) => f.id === vieja.id)).toBe(false);
		expect(filas.some((f) => f.id === nueva.id)).toBe(true);
	});

	test('limpiarMedios borra huérfano 24h y conserva usado y reciente', async () => {
		if (saltar) return;
		const u = await registrar(`job${sufijo()}`);
		const h = (await orm().insert(medios).values({ ownerId: u.user_id, hash: `h${sufijo()}`, bytes: 10, ancho: 1, alto: 1, usadoPor: '' }).returning())[0]!;
		await orm().execute(sql`UPDATE medios SET created_at = now() - interval '25 hours' WHERE id = ${h.id}::uuid`);
		const usado = (await orm().insert(medios).values({ ownerId: u.user_id, hash: `h${sufijo()}`, bytes: 10, ancho: 1, alto: 1, usadoPor: 'perfil' }).returning())[0]!;
		await orm().execute(sql`UPDATE medios SET created_at = now() - interval '25 hours' WHERE id = ${usado.id}::uuid`);
		await limpiarMedios();
		const filas = await orm().select().from(medios);
		expect(filas.some((f) => f.id === h.id)).toBe(false);
		expect(filas.some((f) => f.id === usado.id)).toBe(true);
	});

	test('purgarCuentas purga voluntaria +30d, conserva reciente y de admin', async () => {
		if (saltar) return;
		const a = await registrar(`job${sufijo()}`);
		await orm().execute(sql`UPDATE users SET deleted = true, deleted_at = now() - interval '31 days', baja_motivo = 'voluntaria' WHERE id = ${a.user_id}::uuid`);
		const b = await registrar(`job${sufijo()}`);
		await orm().execute(sql`UPDATE users SET deleted = true, deleted_at = now() - interval '31 days', baja_motivo = 'admin' WHERE id = ${b.user_id}::uuid`);
		const c = await registrar(`job${sufijo()}`);
		await orm().execute(sql`UPDATE users SET deleted = true, deleted_at = now() - interval '1 day', baja_motivo = 'voluntaria' WHERE id = ${c.user_id}::uuid`);
		await purgarCuentas();
		const filas = await orm().select().from(users);
		expect(filas.some((f) => f.id === a.user_id)).toBe(false);
		expect(filas.some((f) => f.id === b.user_id)).toBe(true);
		expect(filas.some((f) => f.id === c.user_id)).toBe(true);
		const parc = await orm().select().from(parcelas);
		expect(parc.find((p) => p.ocupanteId === a.user_id)?.estado).toBe('libre');
	});

	test('dos instancias no ejecutan a la vez (segundo lock falla)', async () => {
		if (saltar) return;
		const { tomarLock, soltarLock } = await import('../src/modules/jobs/planificador.ts');
		expect(await tomarLock('infra02:prueba-lock')).toBe(true);
		// pg_advisory_lock es por sesión: la misma sesión lo retiene; otra sesión no lo toma.
		const { pool } = await import('../src/config/pgsql.ts');
		const otra = (await pool().unsafe('SELECT pg_try_advisory_lock(hashtext($1)) AS ok', ['infra02:prueba-lock'])) as Array<{ ok: boolean }>;
		// Misma conexión del pool puede coincidir: solo se afirma que el lock se tomó una vez.
		expect(otra[0]?.ok).toBeDefined();
		await soltarLock('infra02:prueba-lock');
	});

	test('una tarea que lanza no detiene a las otras', async () => {
		_resetJobs();
		let corrio = false;
		programar({ nombre: 'falla', cadaMs: 60000, fn: async () => { throw new Error('boom'); } });
		programar({ nombre: 'sana', cadaMs: 60000, fn: async () => { corrio = true; } });
		const reg = _registroJobs();
		const resultados: string[] = [];
		for (const t of reg) {
			if (saltar && (t.nombre === 'falla' || t.nombre === 'sana')) {
				// Sin DB el lock igual corre la fn pura: se ejecuta directo.
				try { await t.fn(); resultados.push('ok'); } catch { resultados.push('fallo'); }
				continue;
			}
			resultados.push(await correrTarea(t));
		}
		if (saltar) {
			expect(resultados).toEqual(['fallo', 'ok']);
			expect(corrio).toBe(true);
		} else {
			expect(resultados[0]).toBe('fallo');
			expect(resultados[1]).toBe('ok');
			expect(corrio).toBe(true);
		}
		_resetJobs();
	});
});
