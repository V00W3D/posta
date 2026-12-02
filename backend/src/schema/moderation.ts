// TYPE: Declarative/Data
// ROLE: Tablas Drizzle del dominio moderation (juicios, reportes y reputación).
// RESPONSIBILITY: Declarar las tablas para tipar queries; el DDL versionado vive en drizzle/.
// DEFINES: postJuicios, postVeredictos, chatJuicios, postReports, reports.
//
// Frontera de nombres: la propiedad de TypeScript va en inglés y la columna
// SQL en español; la correspondencia está escrita en la misma línea
// (accountType: text('tipo_cuenta')), así que se lee sin traducir nada.


import { doublePrecision, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { users } from './auth.ts';
import { posts } from './posts.ts';

/**
 * Juicios de Laya por post (IA-03/IA-04). El juez opina; el código guarda.
 * Tipos: veredicto|consenso|resumen|emparejamiento|silencio.
 */
export const postJuicios = pgTable(
	'post_juicios',
	{
		id: uuid('id').primaryKey().default(sql`uuidv7()`),
		postId: uuid('posta_id')
			.notNull()
			.references(() => posts.id, { onDelete: 'cascade' }),
		kind: text('tipo').notNull(),
		content: jsonb('contenido').notNull().default({}),
		confidence: doublePrecision('confianza').notNull().default(0),
		judge: text('juez').notNull().default('stub'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('ix_post_juicios_posta').on(t.postId, t.createdAt)]
);

/** Veredicto cacheado por post (una fila; lo lee el feed). */
export const postVeredictos = pgTable('post_veredictos', {
	postId: uuid('posta_id')
		.primaryKey()
		.references(() => posts.id, { onDelete: 'cascade' }),
	kind: text('tipo').notNull().default('silencio'),
	winner: text('ganador'),
	percent: doublePrecision('porcentaje'),
	votes: integer('votos').notNull().default(0),
	content: jsonb('contenido').notNull().default({}),
	updatedAt: timestamp('actualizado_en', { withTimezone: true }).notNull().defaultNow()
});

/** Juicios sobre chats (operacion|alerta|reputacion). */
export const chatJuicios = pgTable(
	'chat_juicios',
	{
		id: uuid('id').primaryKey().default(sql`uuidv7()`),
		contextType: text('contexto_tipo').notNull(),
		contextId: uuid('contexto_id').notNull(),
		kind: text('tipo').notNull(),
		severity: text('severidad').notNull().default('info'),
		content: jsonb('contenido').notNull().default({}),
		judge: text('juez').notNull().default('stub'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('ix_chat_juicios_ctx').on(t.contextType, t.contextId, t.createdAt)]
);

/**
 * Reportes de postas (endpoint viejo; único por posta+reportero).
 */
export const postReports = pgTable(
	'posta_reportes',
	{
		id: uuid('id').primaryKey().default(sql`uuidv7()`),
		postId: uuid('posta_id')
			.notNull()
			.references(() => posts.id, { onDelete: 'cascade' }),
		reporterId: uuid('reporter_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		reason: text('motivo').notNull(),
		status: text('estado').notNull().default('pendiente'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [uniqueIndex('uq_posta_reportes_posta_reporter').on(t.postId, t.reporterId)]
);

// Tabla única de reportes (MOD-01): absorbe posta_reportes (0019 la puebla).
// objeto_tipo posta|perfil|grupo|mensaje; objeto_id es el id del objeto (uuid);
// reportero_id el denunciante; motivo del enum compartido; detalle opcional ≤200;
// único (objeto_tipo, objeto_id, reportero_id). posta_reportes se conserva para
// el endpoint viejo hasta migrar el cliente.
/**
 * Tabla única de reportes (posta|perfil|grupo|mensaje, única por objeto+reportero).
 */
export const reports = pgTable(
	'reportes',
	{
		id: uuid('id').primaryKey().default(sql`uuidv7()`),
		objectType: text('objeto_tipo').notNull(),
		objectId: uuid('objeto_id').notNull(),
		reporterId: uuid('reporter_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		reason: text('motivo').notNull(),
		detail: text('detalle'),
		status: text('estado').notNull().default('pendiente'),
		// MOD-02: quién, cuándo y qué acción cerró el reporte (reversible 0021).
		resolvedBy: uuid('resuelto_por').references(() => users.id, { onDelete: 'set null' }),
		resolvedAt: timestamp('resuelto_at', { withTimezone: true }),
		action: text('accion'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [uniqueIndex('uq_reportes_objeto_reporter').on(t.objectType, t.objectId, t.reporterId)]
);
