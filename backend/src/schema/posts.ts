// TYPE: Declarative/Data
// ROLE: Tablas Drizzle del dominio posts (postas y sus contenidos asociados).
// RESPONSIBILITY: Declarar las tablas para tipar queries; el DDL versionado vive en drizzle/.
// DEFINES: posts, postOcultos, pollVotos, postItems, postMessages, postViews, media, asistencias.
//
// Frontera de nombres: la propiedad de TypeScript va en inglés y la columna
// SQL en español; la correspondencia está escrita en la misma línea
// (accountType: text('tipo_cuenta')), así que se lee sin traducir nada.


import { boolean, index, integer, jsonb, pgTable, primaryKey, smallint, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { tsvector, users } from './auth.ts';
import { groups } from './groups.ts';

// Postas y contenidos (0001).
/**
 * Postas publicadas (autor, canal, contenido, resolución, visibilidad).
 */
export const posts = pgTable(
	'postas',
	{
		id: uuid('id').primaryKey().default(sql`uuidv7()`),
		authorId: uuid('author_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		canal: text('canal').notNull().default('global'),
		// Creador de documentos: el contenido es una lista de bloques.
		doc: jsonb('doc').notNull().default([]),
		docVersion: integer('doc_version').notNull().default(1),
		tag: text('tag'),
		// TAG-01: etiquetas del clasificador de texto (sin repetir, max 5).
		tags: text('tags').array().notNull().default([]),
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
		groupId: uuid('grupo_id').references(() => groups.id, { onDelete: 'set null' }),
		// AUD-eventos: publico (auto-confirma) | privado (requiere aprobación del autor). Solo eventos.
		eventMode: text('modo_evento').notNull().default('publico'),
		// Fecha del evento (solo eventos; el muro la muestra como cuándo). Null = sin fecha.
		eventDate: timestamp('fecha_evento', { withTimezone: true }),
		// FT-01: tsvector generado del doc para búsqueda full-text (0052).
		searchVector: tsvector('busqueda')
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
	// SOC-13: audio del micrófono (Opus) en directos; NULL = solo texto.
	mediaUrl: text('media_url'),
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

/**
 * Asistencias a eventos (AUD-eventos): pendiente|confirmada|rechazada.
 * Público auto-confirma; privado requiere aprobación del autor.
 * La lista es PRIVADA: solo el autor la ve (GET /postas/:id/asistentes).
 */
/** Símbolo exportado `asistencias`. */
export const asistencias = pgTable(
	'asistencias',
	{
		id: uuid('id').primaryKey().default(sql`uuidv7()`),
		postId: uuid('post_id')
			.notNull()
		.references(() => posts.id, { onDelete: 'cascade' }),
		userId: uuid('user_id')
			.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
		estado: text('estado').notNull().default('pendiente'),
		createdAt: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [uniqueIndex('uq_asistencias_post_user').on(t.postId, t.userId)]
);
