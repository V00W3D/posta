// TYPE: Declarative/Data
// ROLE: Tablas Drizzle del dominio system (rate-limit, idempotencia y auditoría).
// RESPONSIBILITY: Declarar las tablas para tipar queries; el DDL versionado vive en drizzle/.
// DEFINES: rateCounters, idemKeys, auditLog, jobs.
//
// Frontera de nombres: la propiedad de TypeScript va en inglés y la columna
// SQL en español; la correspondencia está escrita en la misma línea
// (accountType: text('tipo_cuenta')), así que se lee sin traducir nada.


import { bigint, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { users } from './auth.ts';

// Contadores compartidos (INFRA-03, 0024): rate-limit e idempotencia entre instancias.
// rate_contadores cuenta ventanas (nombre+clave); idem_claves guarda respuestas (user+key, 24h).
// NOTA INFRA-06/D-19: ambas son UNLOGGED vía migración 0032 (Drizzle no expresa UNLOGGED).
/**
 * Contadores de rate-limit por ventana (nombre+clave).
 */
export const rateCounters = pgTable('rate_contadores', {
	name: text('nombre').notNull(),
	key: text('clave').notNull(),
	n: integer('n').notNull().default(1),
	windowStartMs: bigint('inicio_ms', { mode: 'number' }).notNull()
});

/**
 * Claves de idempotencia con respuesta guardada (usuario+clave, 24h).
 */
export const idemKeys = pgTable('idem_claves', {
	userId: text('user_id').notNull(),
	key: text('key').notNull(),
	body: text('cuerpo').notNull(),
	location: text('location'),
	status: integer('status').notNull(),
	fingerprint: text('huella'),
	createdMs: bigint('creada_ms', { mode: 'number' }).notNull()
});

// Auditoría de acciones administrativas (MOD-03): solo inserción, sin
// endpoint de edición/borrado. Retención mínima 1 año (limpiarAuditoria en api/jobs/tasks.ts).
/**
 * Auditoría de acciones administrativas (solo inserción).
 */
export const auditLog = pgTable(
	'auditoria',
	{
		id: uuid('id').primaryKey().default(sql`uuidv7()`),
		actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
		action: text('accion').notNull(),
		objectType: text('objeto_tipo'),
		objectId: text('objeto_id'),
		detail: jsonb('detalle'),
		ip: text('ip'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		index('idx_auditoria_accion_created').on(t.action, t.createdAt),
		index('idx_auditoria_actor_created').on(t.actorId, t.createdAt),
		index('idx_auditoria_created').on(t.createdAt)
	]
);

/**
 * Cola durable de trabajos (R1): etiquetado async con reintento y backoff.
 * `proximo_intento` agenda el reintento; a los 5 fallos el job queda `muerto`.
 */
export const jobs = pgTable(
	'jobs',
	{
		id: uuid('id').primaryKey().default(sql`uuidv7()`),
		kind: text('tipo').notNull(),
		payload: jsonb('carga').notNull().default(sql`'{}'::jsonb`),
		status: text('estado').notNull().default('pendiente'),
		attempts: integer('intentos').notNull().default(0),
		notBefore: timestamp('proximo_intento', { withTimezone: true }).notNull().defaultNow(),
		lastError: text('error'),
		createdAt: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
		takenAt: timestamp('tomado_en', { withTimezone: true })
	},
	(t) => [index('idx_jobs_pendientes').on(t.notBefore).where(sql`estado = 'pendiente'`)]
);
