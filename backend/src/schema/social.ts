// TYPE: Declarative/Data
// ROLE: Tablas Drizzle del dominio social (conversación, vínculos e interacciones).
// RESPONSIBILITY: Declarar las tablas para tipar queries; el DDL versionado vive en drizzle/.
// DEFINES: conversations, conversationReads, conversationState, InteractionType, postInteractions, messageReactions, links, notifications, userReputation.
//
// Frontera de nombres: la propiedad de TypeScript va en inglés y la columna
// SQL en español; la correspondencia está escrita en la misma línea
// (accountType: text('tipo_cuenta')), así que se lee sin traducir nada.


import { boolean, index, integer, numeric, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { users } from './auth.ts';
import { postMessages, posts } from './posts.ts';

// SOC-05: directos entre dos usuarios (par ordenado a_id<b_id).
// Volátiles (mercado/eventos): 1 chat = 1 posta (propósito); normales: 1 por par.
// Cierre bilateral archiva y bloquea escritura.
/**
 * Conversaciones de directos entre dos usuarios (par ordenado + propósito).
 */
export const conversations = pgTable(
	'conversaciones',
	{
		id: uuid('id').primaryKey().default(sql`uuidv7()`),
		aId: uuid('a_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
		bId: uuid('b_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
		lastMessageAt: timestamp('ultimo_mensaje_at', { withTimezone: true }).notNull().defaultNow(),
		requestedBy: uuid('solicitada_por').references(() => users.id, { onDelete: 'cascade' }),
		// IA-05: Laya compañera por conversación (default true; el toggle la apaga).
		layaOn: boolean('laya_on').notNull().default(true),
		// VOL-01: tipo de chat (normal persiste; volátil muere al finalizar).
		kind: text('tipo', { enum: ['normal', 'volatil'] }).notNull().default('normal'),
		// VOL-02: propósito del volátil (posta de mercado/eventos, única por par).
		postId: uuid('posta_id').references(() => posts.id, { onDelete: 'cascade' }),
		// VOL-03: ciclo de cierre bilateral (verificación -> cerrado archiva).
		status: text('estado', { enum: ['abierto', 'verificacion', 'cerrado'] }).notNull().default('abierto'),
		result: text('resultado', { enum: ['completada', 'cancelada'] }),
		round: integer('intento').notNull().default(0),
		voteA: boolean('voto_a'),
		voteB: boolean('voto_b'),
		canClose: boolean('puede_cerrar').notNull().default(false),
		closedAt: timestamp('cerrada_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		uniqueIndex('uq_conversaciones_par').on(t.aId, t.bId).where(sql`${t.postId} IS NULL`),
		uniqueIndex('uq_conversaciones_proposito').on(t.aId, t.bId, t.postId).where(sql`${t.postId} IS NOT NULL`)
	]
);

/**
 * Lecturas de conversación por usuario (leído_hasta).
 */
export const conversationReads = pgTable(
	'conversacion_lecturas',
	{
		conversationId: uuid('conversacion_id').notNull().references(() => conversations.id, { onDelete: 'cascade' }),
		userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
		readUntil: timestamp('leido_hasta', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [primaryKey({ columns: [t.conversationId, t.userId] })]
);

/**
 * Términos del acuerdo mediados por IA (clave:valor agnóstico: precio_final,
 * moneda, lugar, fecha_hora; único por conversación+clave, vale mercado y más).
 */
export const dealTerms = pgTable(
	'acuerdo_terminos',
	{
		conversationId: uuid('conversacion_id').notNull().references(() => conversations.id, { onDelete: 'cascade' }),
		key: text('clave').notNull(),
		value: text('valor').notNull(),
		messageOrigin: uuid('mensaje_origen'),
		updatedAt: timestamp('actualizado_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [primaryKey({ columns: [t.conversationId, t.key] })]
);

/**
 * Estado propio de conversación (silenciada/oculta por usuario).
 */
export const conversationState = pgTable(
	'conversacion_estado',
	{
		conversationId: uuid('conversacion_id').notNull().references(() => conversations.id, { onDelete: 'cascade' }),
		userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
		muted: boolean('silenciada').notNull().default(false),
		hidden: boolean('oculta').notNull().default(false)
	},
	(t) => [primaryKey({ columns: [t.conversationId, t.userId] })]
);

// Interacciones unificadas (FUND-08): tipo `guardado` | `adhesion:<tipo>` |
// `reaccion:<tipo>`; monto solo con adhesion:ofrecer; único (posta, usuario, tipo).
/**
 * Tipo de interacción (`guardado` | `adhesion:<tipo>` | `reaccion:<tipo>`).
 */
export type InteractionType = string;

/**
 * Interacciones unificadas de postas (guardado/adhesión/reacción, únicas por posta+usuario+tipo).
 */
export const postInteractions = pgTable(
	'posta_interacciones',
	{
		id: uuid('id').primaryKey().default(sql`uuidv7()`),
		postId: uuid('posta_id')
			.notNull()
			.references(() => posts.id, { onDelete: 'cascade' }),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		type: text('tipo').notNull(),
		amount: numeric('monto'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [uniqueIndex('uq_posta_interacciones_posta_user_tipo').on(t.postId, t.userId, t.type)]
);

/**
 * Reacciones a mensajes (únicas por mensaje+usuario+emoji).
 */
export const messageReactions = pgTable(
	'mensaje_reacciones',
	{
		id: uuid('id').primaryKey().default(sql`uuidv7()`),
		messageId: uuid('mensaje_id')
			.notNull()
			.references(() => postMessages.id, { onDelete: 'cascade' }),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		emoji: text('emoji').notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [uniqueIndex('uq_mensaje_reacciones_mensaje_user_emoji').on(t.messageId, t.userId, t.emoji)]
);

// Vínculos entre usuarios (SOC-01): sigue|cercano|bloqueo|silencio,
// pendiente|aceptado; único (origen, destino, tipo); CHECK sin autoseguimiento.
/**
 * Vínculos entre usuarios (sigue|cercano|bloqueo|silencio, pendiente|aceptado).
 */
export const links = pgTable(
	'vinculos',
	{
		id: uuid('id').primaryKey().default(sql`uuidv7()`),
		originId: uuid('origen_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		destinationId: uuid('destino_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		type: text('tipo').notNull(),
		status: text('estado').notNull().default('aceptado'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		uniqueIndex('uq_vinculos_origen_destino_tipo').on(t.originId, t.destinationId, t.type),
		index('idx_vinculos_destino_tipo_estado').on(t.destinationId, t.type, t.status)
	]
);

// Notificaciones (SOC-06): un aviso por destinatario con actor y objeto
// opcionales; agrupa_clave junta avisos parecidos ("3 se sumaron").
// Retención 90 días: la purga la hará el job de INFRA-02 (pendiente).
/**
 * Notificaciones por destinatario (con actor, objeto y clave de agrupación).
 */
export const notifications = pgTable(
	'notificaciones',
	{
		id: uuid('id').primaryKey().default(sql`uuidv7()`),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		type: text('tipo').notNull(),
		actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
		objectType: text('objeto_tipo'),
		objectId: text('objeto_id'),
		groupKey: text('agrupa_clave'),
		readAt: timestamp('leida_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('idx_notif_user_leida_created').on(t.userId, t.readAt, t.createdAt)]
);

/** Suscripciones Web Push (PUSH-01: un navegador = una fila; 404/410 del push service la borra). */
export const pushSubscriptions = pgTable(
	'push_suscripciones',
	{
		id: uuid('id').primaryKey().default(sql`uuidv7()`),
		userId: uuid('user_id')
			.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
		endpoint: text('endpoint').notNull(),
		p256dh: text('p256dh').notNull(),
		auth: text('auth').notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('idx_push_subs_user').on(t.userId), uniqueIndex('uq_push_subs_user_endpoint').on(t.userId, t.endpoint)]
);

/** Reputación como proyección (se recalcula; nadie la edita a mano). */
export const userReputation = pgTable(
	'usuario_reputacion',
	{
		userId: uuid('user_id')
			.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
		rubro: text('rubro').notNull().default('general'),
		bien: integer('bien').notNull().default(0),
		mal: integer('mal').notNull().default(0),
		sinConcrecion: integer('sin_concrecion').notNull().default(0),
		updatedAt: timestamp('actualizado_en', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [uniqueIndex('uq_usuario_reputacion_user_rubro').on(t.userId, t.rubro)]
);
