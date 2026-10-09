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
		{
			username: 'jefe_test',
			role: 'user',
			email: 'jefe_test@posta.local',
			password: process.env.SEED_JEFE_PASSWORD ?? 'Jefe1234',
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
type DemoItem = { kind: 'attribute' | 'date'; key: string; value: string };
type DemoPost = { by: string; canal: string; heading: string; lines: string[]; place: string | null; items: DemoItem[] };

// Posts demo: uno o más por canal para probar tabs y filtros por canal.
// Opt-in: mismo flag que los usuarios demo. Idempotente por título.
// Usa Drizzle (nombres en inglés) para no ensuciar el chequeo de idioma.
const seedDemoPosts = async (): Promise<void> => {
	if (process.env.SEED_DEMO_USERS !== '1') return;
	const db = orm();
	const ids = await db.select({ id: users.id, username: users.username }).from(users);
	const byName = new Map(ids.map((u) => [u.username, u.id]));
	const anonimo = byName.get('anonimo');
	const admin = byName.get('admin');
	if (!anonimo || !admin) return;
	const demos: DemoPost[] = [
		{ by: 'anonimo', canal: 'global', heading: 'Plaza con más árboles', lines: ['¿Plantamos diez árboles en la plaza este otoño?'], place: null, items: [] },
		{ by: 'anonimo', canal: 'global', heading: 'Mateada del domingo', lines: ['Traigan mate y reposera, el atardecer se pone largo.'], place: null, items: [] },
		{ by: 'anonimo', canal: 'mercado', heading: 'Vendo bici usada', lines: ['Bici en buen estado, se retira por el centro.'], place: 'Tucumán, Argentina', items: [{ kind: 'attribute', key: 'precio', value: '15000' }, { kind: 'attribute', key: 'moneda', value: 'ARS' }, { kind: 'attribute', key: 'operacion', value: 'venta' }, { kind: 'attribute', key: 'pais', value: 'Argentina' }, { kind: 'attribute', key: 'provincia', value: 'Tucumán' }] },
		{ by: 'anonimo', canal: 'mercado', heading: 'Compro libro de historia', lines: ['Busco manual de historia argentina, pago bien.'], place: 'Córdoba, Argentina', items: [{ kind: 'attribute', key: 'precio', value: '5000' }, { kind: 'attribute', key: 'moneda', value: 'ARS' }, { kind: 'attribute', key: 'operacion', value: 'compra' }, { kind: 'attribute', key: 'pais', value: 'Argentina' }, { kind: 'attribute', key: 'provincia', value: 'Córdoba' }] },
		{ by: 'anonimo', canal: 'mercado', heading: 'Plomero a domicilio', lines: ['Arreglo canillas y destapo caños, presupuesto sin cargo.'], place: 'Tucumán, Argentina', items: [{ kind: 'attribute', key: 'precio', value: '8000' }, { kind: 'attribute', key: 'moneda', value: 'ARS' }, { kind: 'attribute', key: 'operacion', value: 'servicio' }, { kind: 'attribute', key: 'pais', value: 'Argentina' }, { kind: 'attribute', key: 'provincia', value: 'Tucumán' }] },
		{ by: 'anonimo', canal: 'eventos', heading: 'Peña del sábado', lines: ['Folclore en vivo y empanadas, entrada libre.'], place: 'Club Central', items: [{ kind: 'date', key: 'fecha', value: '2026-10-17' }, { kind: 'attribute', key: 'lugar', value: 'Club Central' }] },
		{ by: 'anonimo', canal: 'eventos', heading: 'Feria del barrio', lines: ['Puestos de comida desde las 10, música a las 16.'], place: 'Plaza principal', items: [{ kind: 'date', key: 'fecha', value: '2026-10-18' }, { kind: 'attribute', key: 'lugar', value: 'Plaza principal' }] },
		{ by: 'anonimo', canal: 'ayuda', heading: 'Mano con la mudanza', lines: ['Busco dos manos el sábado a la mañana.'], place: null, items: [] },
		{ by: 'anonimo', canal: 'ayuda', heading: '¿Alguien tiene escalera?', lines: ['Necesito una escalera alta por una tarde.'], place: null, items: [] },
		{ by: 'anonimo', canal: 'alertas', heading: 'Corte de luz programado', lines: ['Corte en el centro hasta las 18.'], place: 'B° Centro', items: [{ kind: 'attribute', key: 'lugar', value: 'B° Centro' }] },
		{ by: 'anonimo', canal: 'alertas', heading: 'Perro perdido', lines: ['Se perdió Roco cerca de la plaza, tiene collar rojo.'], place: 'Plaza principal', items: [{ kind: 'attribute', key: 'lugar', value: 'Plaza principal' }] },
		{ by: 'admin', canal: 'sistema', heading: 'Mantenimiento del domingo', lines: ['La red pausa el domingo de 2 a 4 de la mañana.'], place: null, items: [] }
	];
	for (const d of demos) {
		const authorId = d.by === 'admin' ? admin : anonimo;
		const doc = [
			{ id: 'a1', type: 'heading', data: { text: d.heading } },
			{ id: 'a2', type: 'text', data: { spans: d.lines.map((text) => ({ text })) } }
		];
		const rows = await db.select({ id: posts.id, doc: posts.doc }).from(posts).where(eq(posts.authorId, authorId));
		const match = rows.find((r) => JSON.stringify(r.doc).includes(d.heading));
		let postId = match?.id;
		if (!postId) {
			const ins = await db.insert(posts).values({ authorId, canal: d.canal, place: d.place, doc: sql`${JSON.stringify(doc)}::JSONB` }).returning({ id: posts.id });
			postId = ins[0]?.id;
			if (!postId) continue;
		}
		// Idempotencia total: se actualizan canal/zona y se regeneran renglones.
		await db.update(posts).set({ canal: d.canal, place: d.place }).where(eq(posts.id, postId));
		await db.delete(postItems).where(eq(postItems.postId, postId));
		for (const [i, it] of d.items.entries()) {
			const data = it.kind === 'date' ? { key: it.key, start: it.value } : { key: it.key, value: it.value };
			await db.insert(postItems).values({ postId, kind: it.kind, label: it.key, data, position: i + 1 });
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
