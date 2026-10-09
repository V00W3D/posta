// TYPE: Functional
// ROLE: Semilla idempotente de catálogos (deja una base vacía funcional).
// RESPONSIBILITY: Insertar o actualizar roles, sexes y plantillas por canal sin duplicar.
// MAIN OPERATION: seed() aplica upserts por clave natural; correr dos veces deja los mismos datos.

import { log } from '../api/telemetry.ts';
import postgres from 'postgres';
import { env } from '../env.ts';
import { orm, closePool } from '../db.ts';
import { users } from '../schema/auth.ts';
import { posts, postItems } from '../schema/posts.ts';
import { CANAL_TEMPLATES, isCanal } from '../contracts/canales.ts';
import { eq, and, sql } from 'drizzle-orm';

// Upsert genérico por clave natural: inserta o actualiza columnas de datos.
// WIRE: tabla/clave son identificadores SQL; se mantienen en ES.
const upsert = async (
	sql: postgres.Sql,
	tabla: string,
	key: string,
	rows: Array<Record<string, unknown>>
): Promise<void> => {
	if (rows.length === 0) return;
	const cols = Object.keys(rows[0]!);
	const data = cols.filter((c) => c !== key);
	for (const row of rows) {
		if (data.length === 0) {
			await sql`
				INSERT INTO ${sql(tabla)} ${sql(row as Record<string, postgres.SerializableParameter>)}
				ON CONFLICT (${sql(key)}) DO NOTHING
			`;
			continue;
		}
		const set = data
			.map((c) => sql`${sql(c)} = ${row[c] as postgres.SerializableParameter}`)
			.reduce((a, b) => sql`${a}, ${b}`);
		await sql`
			INSERT INTO ${sql(tabla)} ${sql(row as Record<string, postgres.SerializableParameter>)}
			ON CONFLICT (${sql(key)}) DO UPDATE SET ${set}
		`;
	}
}

// Siembra los catálogos con upserts: seguro correr dos veces seguidas.
/**
 * Siembra catálogos idempotentes (roles, sexos, plantillas por canal).
 * @param sql Conexión postgres.
 */
export const seed = async (sql: postgres.Sql): Promise<void> => {
	await upsert(sql, 'roles', 'name', [{ name: 'admin' }, { name: 'user' }]);
	await upsert(sql, 'sexes', 'name', [{ name: 'masculino' }, { name: 'femenino' }, { name: 'otro' }]);
	await seedTemplates(sql);
	await seedDemoUsers(sql);
	await seedDemoPosts();
}

// Plantillas por canal: la tabla plantillas se clavea por canal (UNIQUE).
const seedTemplates = async (sql: postgres.Sql): Promise<void> => {
	for (const [canal, esquema] of Object.entries(CANAL_TEMPLATES)) {
		if (!isCanal(canal)) continue;
		await sql`
			INSERT INTO plantillas (canal, esquema)
			VALUES (${canal}, ${JSON.stringify(esquema)}::jsonb)
			ON CONFLICT (canal) DO UPDATE SET esquema = EXCLUDED.esquema
		`;
	}
};

// Usuarios demo solo para desarrollo/testing (decisión Q-02 del dueño).
// Opt-in explícito: solo si SEED_DEMO_USERS === '1'. Con '0' o ausente no se
// crea nada, así en prod no aparecen salvo pedido. Passwords por env con
// default de DEV (no usar en prod): SEED_ADMIN_PASSWORD / SEED_ANONIMO_PASSWORD.
// Idempotente: si el username ya existe no se toca.
const seedDemoUsers = async (sql: postgres.Sql): Promise<void> => {
	if (process.env.SEED_DEMO_USERS !== '1') return;
	const demos = [
		{
			username: 'admin',
			role: 'admin',
			email: 'admin@posta.local',
			password: process.env.SEED_ADMIN_PASSWORD ?? 'Admin1234!',
		},
		{
			username: 'anonimo',
			role: 'user',
			email: 'anonimo@posta.local',
			password: process.env.SEED_ANONIMO_PASSWORD ?? 'Anonimo1234!',
		},
	];
	for (const d of demos) {
		const existe = await sql`SELECT id FROM users WHERE lower(username) = lower(${d.username}) LIMIT 1`;
		if (existe.length > 0) continue;
		const passHash = await Bun.password.hash(d.password, { algorithm: 'argon2id' });
		await sql.begin(async (t) => {
			const roleRow = await t`SELECT id FROM roles WHERE name = ${d.role} LIMIT 1`;
			const roleId = (roleRow[0] as { id: string } | undefined)?.id;
			if (!roleId) throw new Error(`sin rol ${d.role}`);
			const ins = await t`
				INSERT INTO users (username, pass_hash, email, vemail, role_id, tipo_cuenta, deleted, terminos_version, terminos_at)
				VALUES (${d.username}, ${passHash}, ${d.email}, ${d.email}, ${roleId}, 'persona', false, '1.0.0', now())
				ON CONFLICT DO NOTHING
				RETURNING id
			`;
			const userId = (ins[0] as { id: string } | undefined)?.id;
			if (!userId) return;
			await t`INSERT INTO user_names (user_id, kind, name, position) VALUES (${userId}, 'last', ${d.username}, 1) ON CONFLICT DO NOTHING`;
		});
	}
}

// Posts demo para ver el feed con contenido (decisión del dueño).
// Opt-in: mismo flag que los usuarios demo. Idempotente por título.
// Usa Drizzle (nombres en inglés) para no ensuciar el chequeo de idioma.
const seedDemoPosts = async (): Promise<void> => {
	if (process.env.SEED_DEMO_USERS !== '1') return;
	const db = orm();
	const author = await db.select({ id: users.id }).from(users).where(eq(users.username, 'anonimo')).limit(1);
	const authorId = author[0]?.id;
	if (!authorId) return;
	const demos = [
		{ canal: 'mercado', heading: 'Demo mercado: bicicleta', lines: ['Bici usada en buen estado, se retira por el centro.'], items: [{ key: 'precio', value: '15000' }, { key: 'moneda', value: 'ARS' }] },
		{ canal: 'ayuda', heading: 'Demo ayuda: mano con la mudanza', lines: ['Busco dos manos el sábado a la mañana.'], items: [] },
		{ canal: 'alertas', heading: 'Demo aviso: corte de luz', lines: ['Corte programado en el centro hasta las 18.'], items: [] },
		{ canal: 'global', heading: 'Demo diálogo: plaza con más árboles', lines: ['¿Plantamos diez árboles en la plaza este otoño?'], items: [] }
	];
	for (const d of demos) {
		const doc = [
			{ id: 'a1', type: 'heading', data: { text: d.heading } },
			{ id: 'a2', type: 'text', data: { spans: d.lines.map((text) => ({ text })) } }
		];
		const rows = await db.select({ id: posts.id, doc: posts.doc }).from(posts).where(eq(posts.authorId, authorId));
		const match = rows.find((r) => JSON.stringify(r.doc).includes(d.heading));
		let postId = match?.id;
		if (!postId) {
			const ins = await db.insert(posts).values({ authorId, canal: d.canal, doc: sql`${JSON.stringify(doc)}::JSONB` }).returning({ id: posts.id });
			postId = ins[0]?.id;
			if (!postId) continue;
		}
		// Idempotencia total: se regeneran los renglones (position arranca en 1).
		await db.delete(postItems).where(eq(postItems.postId, postId));
		for (const [i, it] of d.items.entries()) {
			await db.insert(postItems).values({ postId, kind: 'attribute', label: it.key, data: { key: it.key, value: it.value }, position: i + 1 });
		}
	}
}

if (import.meta.main) {
	const sql = postgres(env.PG_URL, { max: 1 });
	try {
		await seed(sql);
		log.info('seed aplicada');
	} catch (err) {
		log.error('falló db:seed', { causa: err instanceof Error ? err.message : String(err) });
		process.exitCode = 1;
	} finally {
		await closePool();
		await sql.end();
	}
}
