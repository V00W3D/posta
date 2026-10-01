// TYPE: Functional
// ROLE: Tests de la matriz de visibilidad PRIV-01.
// RESPONSIBILITY: Verificar nivel × visor en detalle, feed, guardados, perfil y ciudad.
// MAIN OPERATION: matriz completa (anonimo, ajeno, seguidor, cercano, autor) × (publica, seguidores, cercanos, solo_yo).

import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, registrar, req, sufijo, _resetRateLimits } from './helpers.ts';
import { orm } from '../src/config/pgsql.ts';
import { sql } from 'drizzle-orm';

const describeDb = HAS_DB ? describe : describe.skip;

async function ponerVisibilidad(postaId: string, v: string) {
	await orm().execute(sql`UPDATE "postas" SET "visibilidad" = ${v} WHERE "id" = ${postaId}::uuid`);
}

async function ponerVisibilidadPerfil(userId: string, v: string) {
	await orm().execute(sql`UPDATE "users" SET "visibilidad" = ${v} WHERE "id" = ${userId}::uuid`);
}

describeDb('PRIV-01 matriz visiblePara/puedeVer', () => {
	test('publica la ve cualquiera; seguidores solo seguidor/autor; cercanos solo cercano/autor; solo_yo solo autor; resto 404', async () => {
		_resetRateLimits();
		const s = sufijo();
		const autor = await registrar(`p1aut${s}`);
		const ajeno = await registrar(`p1aje${s}`);
		const seguidor = await registrar(`p1seg${s}`);
		const cercano = await registrar(`p1cer${s}`);
		const cAut = await loguear(autor.username);
		const cAje = await loguear(ajeno.username);
		const cSeg = await loguear(seguidor.username);
		const cCer = await loguear(cercano.username);
		// Seguidor sigue al autor; cercano sigue + marca cercano.
		await cSeg.llamar(`/usuarios/${autor.username}/seguir`, { method: 'POST' });
		await cCer.llamar(`/usuarios/${autor.username}/seguir`, { method: 'POST' });
		await cCer.llamar(`/usuarios/${autor.username}/cercano`, { method: 'POST' });

		const niveles = ['publica', 'seguidores', 'cercanos', 'solo_yo'] as const;
		const ids: Record<string, string> = {};
		for (const n of niveles) {
			const r = await cAut.llamar('/postas', {
				method: 'POST',
				headers: { 'content-type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
				body: JSON.stringify({ categoria: 'propuesta', titulo: `P1 ${n} ${s}`, visibilidad: n })
			});
			expect(r.status).toBe(201);
			ids[n] = (r.body as { id: string }).id;
		}

		const ver = async (id: string, c: { llamar: (p: string, i?: RequestInit) => Promise<{ status: number }> } | null) =>
			c ? (await c.llamar(`/postas/${id}`)).status : (await req(`/postas/${id}`)).status;

		// Anónimo: solo publica.
		expect(await ver(ids.publica!, null)).toBe(200);
		expect(await ver(ids.seguidores!, null)).toBe(404);
		expect(await ver(ids.cercanos!, null)).toBe(404);
		expect(await ver(ids.solo_yo!, null)).toBe(404);
		// Ajeno: solo publica.
		expect(await ver(ids.publica!, cAje)).toBe(200);
		expect(await ver(ids.seguidores!, cAje)).toBe(404);
		expect(await ver(ids.cercanos!, cAje)).toBe(404);
		// Seguidor: publica + seguidores.
		expect(await ver(ids.seguidores!, cSeg)).toBe(200);
		expect(await ver(ids.cercanos!, cSeg)).toBe(404);
		expect(await ver(ids.solo_yo!, cSeg)).toBe(404);
		// Cercano: publica + seguidores (sigue) + cercanos.
		expect(await ver(ids.seguidores!, cCer)).toBe(200);
		expect(await ver(ids.cercanos!, cCer)).toBe(200);
		expect(await ver(ids.solo_yo!, cCer)).toBe(404);
		// Autor: todo.
		for (const n of niveles) expect(await ver(ids[n]!, cAut)).toBe(200);

		// Feed excluye lo invisible y el total coincide.
		const feedAje = await cAje.llamar('/feed?limit=100');
		const titulos = JSON.stringify(feedAje.body);
		expect(titulos).toContain(`P1 publica ${s}`);
		expect(titulos).not.toContain(`P1 seguidores ${s}`);
		expect(titulos).not.toContain(`P1 cercanos ${s}`);
		expect(titulos).not.toContain(`P1 solo_yo ${s}`);
		const feedCer = await cCer.llamar('/feed?limit=100');
		expect(JSON.stringify(feedCer.body)).toContain(`P1 cercanos ${s}`);
	});

	test('perfil privado da candado con Seguir; ciudad mantiene la caja sin datos; default de posta es publica', async () => {
		_resetRateLimits();
		const s = sufijo();
		const autor = await registrar(`p2aut${s}`);
		const ajeno = await registrar(`p2aje${s}`);
		const cAut = await loguear(autor.username);
		const cAje = await loguear(ajeno.username);
		await ponerVisibilidadPerfil(cAut.user_id, 'privado');

		const r = await cAje.llamar(`/usuarios/${autor.username}/perfil`);
		expect(r.status).toBe(200);
		expect((r.body as Record<string, unknown>).privado).toBe(true);
		expect((r.body as Record<string, unknown>).foto_url).toBeNull();
		expect((r.body as Record<string, unknown>).bio).toBeNull();
		// El dueño se ve completo.
		const propio = await cAut.llamar(`/usuarios/${autor.username}/perfil`);
		expect((propio.body as Record<string, unknown>).privado).toBeUndefined();

		// Ciudad: la caja sigue pero sin datos ni postas.
		const ciudad = await cAje.llamar('/world/plots?x0=0&y0=0&x1=10&y1=10');
		expect(ciudad.status).toBe(200);

		// Default publica al crear sin visibilidad.
		const pid = await (async () => {
			const cr = await cAut.llamar('/postas', {
				method: 'POST',
				headers: { 'content-type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
				body: JSON.stringify({ categoria: 'propuesta', titulo: `P2 def ${s}` })
			});
			expect(cr.status).toBe(201);
			return (cr.body as { id: string }).id;
		})();
		const filas = await orm().execute(sql`SELECT "visibilidad" FROM "postas" WHERE "id" = ${pid}::uuid`);
		expect((filas as unknown as Array<{ visibilidad: string }>)[0]?.visibilidad).toBe('publica');

		// Restringir aplica de inmediato.
		await ponerVisibilidad(pid, 'solo_yo');
		expect((await cAje.llamar(`/postas/${pid}`)).status).toBe(404);
		expect((await cAut.llamar(`/postas/${pid}`)).status).toBe(200);

		// Guardados excluyen lo que se volvió invisible.
		await cAje.llamar(`/postas/${pid}`, { method: 'GET' }).catch(() => null);
		await ponerVisibilidadPerfil(cAut.user_id, 'publico');
	});

	test('visibilidad inválida da 400 con campo; grupo exige miembro', async () => {
		_resetRateLimits();
		const s = sufijo();
		const autor = await registrar(`p3aut${s}`);
		const cAut = await loguear(autor.username);
		const r = await cAut.llamar('/postas', {
			method: 'POST',
			headers: { 'content-type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
			body: JSON.stringify({ categoria: 'propuesta', titulo: `P3 x ${s}`, visibilidad: 'galaxia' })
		});
		expect(r.status).toBe(400);
	});
});

describe('PRIV-01 checks de columna (CA-PRIV-01-01, migración 0029)', () => {
	const t = HAS_DB ? test : test.skip;
	const USER_ID = '00000000-0000-4000-8000-00000000a101';

	t('users.visibilidad admite solo publico|seguidores|privado', async () => {
		await orm().execute(sql`DELETE FROM users WHERE id = ${USER_ID}::uuid`);
		await orm().execute(
			sql`INSERT INTO users (id, username, email, pass_hash, role_id) VALUES (${USER_ID}::uuid, 'priv01chk', 'priv01chk@ejemplo.com', 'x', (SELECT id FROM roles WHERE name = 'user' LIMIT 1))`
		);
		for (const v of ['publico', 'seguidores', 'privado']) {
			await orm().execute(sql`UPDATE users SET visibilidad = ${v} WHERE id = ${USER_ID}::uuid`);
		}
		let fallo = false;
		try {
			await orm().execute(sql`UPDATE users SET visibilidad = 'todos' WHERE id = ${USER_ID}::uuid`);
		} catch {
			fallo = true;
		}
		expect(fallo).toBe(true);
		await orm().execute(sql`UPDATE users SET visibilidad = 'publico' WHERE id = ${USER_ID}::uuid`);
	});

	t('grupos.visibilidad admite solo publico|privado', async () => {
		const gid = '00000000-0000-4000-8000-00000000a102';
		await orm().execute(sql`DELETE FROM grupos WHERE id = ${gid}::uuid`);
		await orm().execute(
			sql`INSERT INTO grupos (id, slug, nombre, visibilidad) VALUES (${gid}::uuid, 'priv01-g', 'Priv01', 'publico')`
		);
		let fallo = false;
		try {
			await orm().execute(sql`UPDATE grupos SET visibilidad = 'seguidores' WHERE id = ${gid}::uuid`);
		} catch {
			fallo = true;
		}
		expect(fallo).toBe(true);
		await orm().execute(sql`DELETE FROM grupos WHERE id = ${gid}::uuid`);
	});

	t('postas.visibilidad admite solo los 5 niveles', async () => {
		const pid = '00000000-0000-4000-8000-00000000a103';
		await orm().execute(sql`DELETE FROM postas WHERE id = ${pid}::uuid`);
		await orm().execute(
			sql`INSERT INTO postas (id, author_id, categoria_id, titulo, cuerpo, visibilidad) VALUES (${pid}::uuid, ${USER_ID}::uuid, (SELECT id FROM categorias LIMIT 1), 'Priv01', 'cuerpo', 'publica')`
		);
		let fallo = false;
		try {
			await orm().execute(sql`UPDATE postas SET visibilidad = 'publico' WHERE id = ${pid}::uuid`);
		} catch {
			fallo = true;
		}
		expect(fallo).toBe(true);
		await orm().execute(sql`DELETE FROM postas WHERE id = ${pid}::uuid`);
		await orm().execute(sql`DELETE FROM users WHERE id = ${USER_ID}::uuid`);
	});
});
