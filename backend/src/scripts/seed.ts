// TYPE: Functional
// ROLE: Semilla idempotente de catálogos (deja una base vacía funcional).
// RESPONSIBILITY: Insertar o actualizar roles, sexes, categories, zones y templates sin duplicar.
// MAIN OPERATION: seed() aplica upserts por clave natural; correr dos veces deja los mismos datos.

import { log } from '../api/telemetry.ts';
import postgres from 'postgres';
import { env } from '../env.ts';
import { SMT_BOUNDARY } from './seed-data/smt.ts';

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

const CATEGORIES = [
	{ slug: 'venta_oferta', label_es: 'Venta/Oferta', label_en: 'For sale / Offer', accent_hex: '#B7791F', icon: 'tag', sort_order: 1, active: true },
	{ slug: 'objetos_perdidos', label_es: 'Objetos perdidos', label_en: 'Lost & found', accent_hex: '#3B6E8F', icon: 'search', sort_order: 2, active: true },
	{ slug: 'alerta_reporte', label_es: 'Alerta/Reporte', label_en: 'Alert / Report', accent_hex: '#B4432A', icon: 'triangle-alert', sort_order: 3, active: true },
	{ slug: 'ayuda_mutua', label_es: 'Ayuda mutua', label_en: 'Mutual aid', accent_hex: '#5F7A52', icon: 'hand-heart', sort_order: 4, active: true },
	{ slug: 'propuesta', label_es: 'Propuesta', label_en: 'Proposal', accent_hex: '#7C5295', icon: 'lightbulb', sort_order: 5, active: true },
	{ slug: 'servicio', label_es: 'Servicio', label_en: 'Service', accent_hex: '#3F7068', icon: 'wrench', sort_order: 6, active: true },
	{ slug: 'lugares', label_es: 'Lugares', label_en: 'Places', accent_hex: '#8A6D3B', icon: 'map-pin', sort_order: 7, active: true }
];

const ZONES_WITHOUT_POLYGON = [
	{ code: 'MAD', name: 'Madrid', kind: 'ciudad', country: 'ES', source: 'Catálogo global sin polígono — verificar por nombre no aplica' },
	{ code: 'CDMX', name: 'Ciudad de México', kind: 'ciudad', country: 'MX', source: 'Catálogo global sin polígono — verificar por nombre no aplica' },
	{ code: 'LIM', name: 'Lima', kind: 'ciudad', country: 'PE', source: 'Catálogo global sin polígono — verificar por nombre no aplica' },
	{ code: 'BCN', name: 'Barcelona', kind: 'ciudad', country: 'ES', source: 'Catálogo global sin polígono — verificar por nombre no aplica' },
	{ code: 'BUE', name: 'Buenos Aires', kind: 'ciudad', country: 'AR', source: 'Catálogo global sin polígono — verificar por nombre no aplica' },
	{ code: 'BOG', name: 'Bogotá', kind: 'ciudad', country: 'CO', source: 'Catálogo global sin polígono — verificar por nombre no aplica' },
	{ code: 'MVD', name: 'Montevideo', kind: 'ciudad', country: 'UY', source: 'Catálogo global sin polígono — verificar por nombre no aplica' },
	{ code: 'ROM', name: 'Roma', kind: 'ciudad', country: 'IT', source: 'Catálogo global sin polígono — verificar por nombre no aplica' },
	{ code: 'STG', name: 'Santiago', kind: 'ciudad', country: 'CL', source: 'Catálogo global sin polígono — verificar por nombre no aplica' }
];

const TEMPLATES: Record<string, unknown[]> = {
	alerta_reporte: [],
	ayuda_mutua: [],
	lugares: [
		{ key: 'rubro', hint: 'Qué tipo de lugar es', kind: 'attribute', label_es: 'Rubro', required: true },
		{ key: 'direccion', hint: 'Dónde queda', kind: 'location', label_es: 'Dirección', required: true },
		{ key: 'contacto', hint: 'Teléfono o red del lugar', kind: 'attribute', label_es: 'Contacto', required: true },
		{ key: 'horario', hint: 'Cuándo abre', kind: 'attribute', label_es: 'Horario', required: false }
	],
	objetos_perdidos: [
		{ key: 'contacto', hint: 'Cómo ubicarte', kind: 'attribute', label_es: 'Contacto', required: true }
	],
	propuesta: [{ key: 'fecha', hint: 'Cuándo se propone', kind: 'date', label_es: 'Fecha', required: false }],
	servicio: [
		{ key: 'rubro', hint: 'Qué servicio ofrecés', kind: 'attribute', label_es: 'Rubro', required: true },
		{ key: 'contacto', hint: 'Cómo contratarte', kind: 'attribute', label_es: 'Contacto', required: true }
	],
	venta_oferta: [
		{ key: 'precio', hint: 'Precio en pesos', kind: 'attribute', label_es: 'Precio', required: true },
		{ key: 'foto', hint: 'Foto de lo que vendés', kind: 'image', label_es: 'Foto', required: true }
	]
};

// Siembra los catálogos con upserts: seguro correr dos veces seguidas.
/**
 * Siembra catálogos idempotentes (roles, sexos, categorías, zonas, plantillas).
 * @param sql Conexión postgres.
 */
export const seed = async (sql: postgres.Sql): Promise<void> => {
	await upsert(sql, 'roles', 'name', [{ name: 'admin' }, { name: 'user' }]);
	await upsert(sql, 'sexes', 'name', [{ name: 'masculino' }, { name: 'femenino' }, { name: 'otro' }]);
	await upsert(sql, 'categorias', 'slug', CATEGORIES);
	await upsert(sql, 'zones', 'code', ZONES_WITHOUT_POLYGON);
	await sql`
		INSERT INTO zones (code, name, kind, country, boundary, source)
		VALUES ('SMT', 'San Miguel de Tucumán', 'ciudad', 'AR', ${JSON.stringify(SMT_BOUNDARY)}::jsonb, 'OSM relation 3486117 (ODbL) — descargado 2026-09-16')
		ON CONFLICT (code) DO UPDATE SET
			name = EXCLUDED.name, kind = EXCLUDED.kind, country = EXCLUDED.country,
			boundary = EXCLUDED.boundary, source = EXCLUDED.source
	`;
	const categories = await sql`SELECT id, slug FROM categorias`;
	for (const c of categories) {
		const schema = TEMPLATES[c.slug as string];
		if (schema === undefined) continue;
		await sql`
			INSERT INTO plantillas (categoria_id, esquema)
			VALUES (${c.id as string}, ${JSON.stringify(schema)}::jsonb)
			ON CONFLICT (categoria_id) DO UPDATE SET esquema = EXCLUDED.esquema
		`;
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
		await sql.end();
	}
}
