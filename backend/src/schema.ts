// TYPE: Declarative/Data
// ROLE: Schema Drizzle fuente de verdad de las tablas (DDL vía drizzle/ + db:migrate).
// RESPONSIBILITY: Declarar las 15 tablas del dominio para tipar queries y generar migraciones.
// DEFINES: roles, sexes, categorias, users, user_names, user_atributos, tokens, grupos, grupo_miembros, postas, posta_items, posta_mensajes, posta_interacciones, posta_reportes, reportes, plantillas, rate_contadores, idem_claves.
// NOTA FUND-07: posta_borradores y posta_borrador_mensajes se eliminaron (sin uso, sin asistente de IA);
// NOTA POST-03: pos_x/pos_y de postas se eliminaron con PATCH /postas/:id/posicion (legado del tablero).
// NOTA FUND-08: posta_guardados y posta_adhesiones se unificaron en posta_interacciones (0011).
// NOTA Q-04: lat/lng/zone de postas y la tabla zones se eliminaron (sin filtros geográficos).
// NOTA MAPA-12: la ciudad persistente y las coordenadas de isla de users y grupos se eliminaron con el mapa (0036).

import {
	pgTable,
	uuid,
	text,
	boolean,
	timestamp,
	jsonb,
	numeric,
	doublePrecision,
	smallint,
	integer,
	bigint,
	index,
	primaryKey,
	uniqueIndex
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

// Catálogos base (0001).
/**
 * Roles de cuenta (admin, user).
 */
export const roles = pgTable('roles', {
	id: uuid('id').primaryKey().default(sql`uuidv7()`),
	name: text('name').notNull().unique(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});

/**
 * Sexos del catálogo base.
 */
export const sexes = pgTable('sexes', {
	id: uuid('id').primaryKey().default(sql`uuidv7()`),
	name: text('name').notNull().unique(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});

// Catálogos base (0001; device_types se eliminó en 0010: ip/user_agent viven en tokens).

/**
 * Categorías de postas (slug, etiquetas ES/EN, acento, icono, orden, activa).
 */
export const categories = pgTable('categorias', {
	id: uuid('id').primaryKey().default(sql`uuidv7()`),
	slug: text('slug').notNull().unique(),
	labelEs: text('label_es').notNull(),
	labelEn: text('label_en').notNull(),
	accentHex: text('accent_hex').notNull(),
	icon: text('icon').notNull(),
	sortOrder: smallint('sort_order').notNull().default(0),
	active: boolean('active').notNull().default(true),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});

// Identidad y tokens únicos (0001 + 0010 tokens).
// Unicidad case-insensitive (AUTH-01): además del UNIQUE exacto, índices
// únicos sobre lower(username) y lower(email) para que la carrera con
// distinta capitalización termine en 409, no en 500.
/**
 * Usuarios (credenciales con hash, perfil, visibilidad, baja y suspensión).
 */
export const users = pgTable('users', {
	id: uuid('id').primaryKey().default(sql`uuidv7()`),
	username: text('username').notNull().unique(),
	passHash: text('pass_hash').notNull(),
	email: text('email').notNull().unique(),
	vemail: text('vemail').unique(),
	phone: text('phone').unique(),
	vphone: text('vphone').unique(),
	roleId: uuid('role_id')
		.notNull()
		.references(() => roles.id),
	photoUrl: text('foto_url'),
	bio: text('bio'),
	accountType: text('tipo_cuenta').notNull().default('persona'),
	sexId: uuid('sex_id').references(() => sexes.id),
	deleted: boolean('deleted').notNull().default(false),
	deletedAt: timestamp('deleted_at', { withTimezone: true }),
	// PRIV-01: publico|seguidores|privado (default publico; reversible 0017).
	visibility: text('visibilidad').notNull().default('publico'),
	// AUTH-12: 'voluntaria' (DELETE /me, restaurable 30d) | 'admin' (DELETE /admin/users/:id, no se restaura sola) | null.
	deactivationReason: text('baja_motivo'),
	// MOD-02: suspensión temporal (reversible 0021). Con plazo vigente no inicia
	// sesión (403 solo con clave correcta) ni conserva sesiones.
	suspendedUntil: timestamp('suspendido_hasta', { withTimezone: true }),
	suspensionReason: text('suspension_motivo'),
	// LEG-01: versión de legales aceptada + cuándo (null = debe aceptar).
	termsVersion: text('terminos_version'),
	termsAt: timestamp('terminos_at', { withTimezone: true }),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, (t) => [
	uniqueIndex('uq_users_username_ci').on(sql`lower(${t.username})`),
	uniqueIndex('uq_users_email_ci').on(sql`lower(${t.email})`)
]);

/**
 * Nombres del usuario por partes (first/additional/last con posición).
 */
export const userNames = pgTable('user_names', {
	id: uuid('id').primaryKey().default(sql`uuidv7()`),
	userId: uuid('user_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	kind: text('kind').notNull(),
	name: text('name').notNull(),
	position: smallint('position').notNull()
});

/**
 * Atributos libres del usuario (clave/valor/visible, única por usuario+clave).
 */
export const userAttributes = pgTable(
	'user_atributos',
	{
		id: uuid('id').primaryKey().default(sql`uuidv7()`),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		key: text('clave').notNull(),
		value: text('valor').notNull(),
		visible: boolean('visible').notNull().default(true),
		// GRUP-01 no existe: owner preparado nullable sin uso (hoy siempre usuario dueño = user_id).
		ownerType: text('owner_tipo'),
		ownerId: uuid('owner_id'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [uniqueIndex('uq_user_atributos_user_clave').on(t.userId, t.key)]
);

// Sesiones, verificación y recovery en una sola tabla (0010).
/**
 * Sesiones, verificación y recovery en una sola tabla (por kind + hash).
 */
export const tokens = pgTable(
	'tokens',
	{
		id: uuid('id').primaryKey().default(sql`uuidv7()`),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		kind: text('kind').notNull(),
		tokenHash: text('token_hash').notNull(),
		familyId: uuid('family_id'),
		persistent: boolean('persistente').notNull().default(false),
		payload: text('payload'),
		attempts: smallint('intentos').notNull().default(0),
		ip: text('ip'),
		userAgent: text('user_agent'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		usedAt: timestamp('used_at', { withTimezone: true }),
		revokedAt: timestamp('revoked_at', { withTimezone: true })
	},
	(t) => [
		uniqueIndex('uq_tokens_kind_hash').on(t.kind, t.tokenHash),
		index('idx_tokens_user_kind').on(t.userId, t.kind),
		index('idx_tokens_family').on(t.familyId),
		index('idx_tokens_expires').on(t.expiresAt)
	]
);

// Postas y contenidos (0001).
/**
 * Postas publicadas (autor, categoría, contenido, resolución, visibilidad).
 */
export const posts = pgTable(
	'postas',
	{
		id: uuid('id').primaryKey().default(sql`uuidv7()`),
		authorId: uuid('author_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		categoryId: uuid('categoria_id')
			.notNull()
			.references(() => categories.id),
		// Creador de documentos: el contenido es una lista de bloques.
		doc: jsonb('doc').notNull().default([]),
		docVersion: integer('doc_version').notNull().default(1),
		tag: text('tag'),
		resolutionRule: text('regla_resolucion').notNull().default('expira'),
		resolved: boolean('resolved').notNull().default(false),
		resolvedBy: uuid('resolved_by').references(() => users.id, { onDelete: 'set null' }),
		deleted: boolean('deleted').notNull().default(false),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
		expiresAt: timestamp('expires_at', { withTimezone: true }),
		style: jsonb('estilo').notNull().default({}),
		views: integer('vistas').notNull().default(0),
		price: text('precio'),
		place: text('lugar'),
		flexPrice: boolean('flex_price').notNull().default(false),
		available: boolean('disponible').notNull().default(true),
		// PRIV-01: publica|seguidores|cercanos|grupo|solo_yo (default publica; reversible 0017).
		visibility: text('visibilidad').notNull().default('publica'),
		groupId: uuid('grupo_id').references(() => groups.id, { onDelete: 'set null' })
	},
	(t) => [index('idx_postas_author').on(t.authorId), index('idx_postas_grupo').on(t.groupId)]
);

/** Exclusiones de la visibilidad personalizada: quién no ve cada post. */
export const postOcultos = pgTable(
	'post_ocultos',
	{
		postId: uuid('post_id')
			.notNull()
		.references(() => posts.id, { onDelete: 'cascade' }),
		userId: uuid('user_id')
			.notNull()
		.references(() => users.id, { onDelete: 'cascade' })
	},
	(t) => [primaryKey({ columns: [t.postId, t.userId] })]
);

/** Votos de encuestas/quiz: un voto por opción (múltiple = varias filas). */
export const pollVotos = pgTable(
	'poll_votos',
	{
		postId: uuid('post_id')
			.notNull()
			.references(() => posts.id, { onDelete: 'cascade' }),
		bloqueId: text('bloque_id').notNull(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		opcion: integer('opcion').notNull(),
		creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [primaryKey({ columns: [t.postId, t.bloqueId, t.userId, t.opcion] })]
);

/**
 * Renglones de la posta (attribute/location/date/image con posición).
 */
export const postItems = pgTable('posta_items', {
	id: uuid('id').primaryKey().default(sql`uuidv7()`),
	postId: uuid('posta_id')
		.notNull()
		.references(() => posts.id, { onDelete: 'cascade' }),
	kind: text('kind').notNull(),
	label: text('label'),
	data: jsonb('data').notNull().default({}),
	position: smallint('position').notNull(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});

/**
 * Mensajes de posta, directos y grupos en tabla única (por contexto_tipo+contexto_id).
 */
export const postMessages = pgTable('mensajes', {
	id: uuid('id').primaryKey().default(sql`uuidv7()`),
	contextType: text('contexto_tipo').notNull().default('posta'),
	contextId: uuid('contexto_id').notNull(),
	authorId: uuid('author_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	body: text('cuerpo').notNull(),
	// POST-14: hilos anidados — padre opcional del mismo contexto; NULL = raíz.
	// Borrado del padre → SET NULL (los hijos quedan como raíces, no se pierden).
	parentId: uuid('parent_id'),
	// SOC-05: tabla única (posta|directo|grupo); posta usa contexto_id=posta.id,
	// directo usa contexto_id=conversacion.id. MOD-02: deleted oculta sin borrar.
	editedAt: timestamp('editado_at', { withTimezone: true }),
	deleted: boolean('deleted').notNull().default(false),
	deletedAt: timestamp('deleted_at', { withTimezone: true }),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, (t) => [index('idx_mensajes_ctx_created').on(t.contextType, t.contextId, t.createdAt, t.id), index('idx_mensajes_parent').on(t.parentId)]);

// SOC-05: directos entre dos usuarios (par ordenado a_id<b_id, único).
/**
 * Conversaciones de directos entre dos usuarios (par ordenado único).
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
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [uniqueIndex('uq_conversaciones_par').on(t.aId, t.bId)]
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

// POST-02: una fila por visitante cada 24h (visitante = u:<userId> o ip:<hmac>;
// la IP jamás va en claro). Si insertar falla por único, la vista ya contó.
/**
 * Vistas de postas (una fila por visitante cada 24h; IP jamás en claro).
 */
export const postViews = pgTable(
	'posta_vistas',
	{
		id: uuid('id').primaryKey().default(sql`uuidv7()`),
		postId: uuid('posta_id')
			.notNull()
			.references(() => posts.id, { onDelete: 'cascade' }),
		visitor: text('visitante').notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [uniqueIndex('uq_posta_vistas_posta_visitante').on(t.postId, t.visitor)]
);

/**
 * Plantillas de renglones por categoría (esquema JSON).
 */
export const templates = pgTable('plantillas', {
	id: uuid('id').primaryKey().default(sql`uuidv7()`),
	categoryId: uuid('categoria_id')
		.notNull()
		.unique()
		.references(() => categories.id, { onDelete: 'cascade' }),
	templateSchema: jsonb('esquema').notNull(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});

// Grupos (GRUP-01): el nombre sí es visible (comentario,
// decisión del dueño: a diferencia de las cajas de usuarios). PRIV-01 no
// existe: sin columna de visibilidad (comentario, no rama).
/**
 * Grupos.
 */
export const groups = pgTable(
	'grupos',
	{
		id: uuid('id').primaryKey().default(sql`uuidv7()`),
		slug: text('slug').notNull().unique(),
		name: text('nombre').notNull(),
		bio: text('bio'),
		photoUrl: text('foto_url'),
		type: text('tipo').notNull().default('comunidad'),
		createdBy: uuid('creado_por').references(() => users.id, { onDelete: 'set null' }),
		// PRIV-01: publico|privado (default publico; reversible 0017).
		visibility: text('visibilidad').notNull().default('publico'),
		deleted: boolean('deleted').notNull().default(false),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [uniqueIndex('uq_grupos_slug_ci').on(sql`lower(${t.slug})`)]
);

// Miembros del grupo (GRUP-02: rol owner|admin|miembro, estado activo|invitado|solicitud;
// único (grupo_id, user_id); checks en migración 0006).
/**
 * Miembros del grupo (rol owner|admin|miembro, estado activo|invitado|solicitud).
 */
export const groupMembers = pgTable(
	'grupo_miembros',
	{
		id: uuid('id').primaryKey().default(sql`uuidv7()`),
		groupId: uuid('grupo_id')
			.notNull()
			.references(() => groups.id, { onDelete: 'cascade' }),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		role: text('rol').notNull().default('miembro'),
		status: text('estado').notNull().default('activo'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [uniqueIndex('uq_grupo_miembros_grupo_user').on(t.groupId, t.userId)]
);

// Ajustes de privacidad y avisos (PRIV-02): user_id PK, valores jsonb (esquema en shared/ajustes.ts).
/**
 * Ajustes de privacidad y avisos por usuario (valores jsonb).
 */
export const userSettings = pgTable('user_ajustes', {
	userId: uuid('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
	valores: jsonb('valores').notNull().default({}),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
});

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

// Medios subidos (MED-01): fotos propias reencodadas a WebP sin EXIF.
// hash sha256 del original deduplica; usado_por marca consumo; huérfanos
// (>24h sin uso) los purga el job de INFRA-02 (pendiente).
/**
 * Medios subidos (WebP sin EXIF, dedup por hash, marca de uso).
 */
export const media = pgTable(
	'medios',
	{
		id: uuid('id').primaryKey().default(sql`uuidv7()`),
		ownerId: uuid('owner_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		hash: text('hash').notNull().unique(),
		bytes: integer('bytes').notNull(),
		width: integer('ancho').notNull(),
		height: integer('alto').notNull(),
		usedBy: text('usado_por').notNull().default(''),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('idx_medios_owner').on(t.ownerId)]
);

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
