// TYPE: Declarative/Data
// ROLE: Schema Drizzle fuente de verdad de las tablas (DDL vía drizzle/ + db:migrate).
// RESPONSIBILITY: Declarar las 21 tablas del dominio para tipar queries y generar migraciones.
// DEFINES: roles, sexes, device_types, categorias, zones, users, user_names, user_atributos, devices, sessions, refresh_tokens, user_tokens, postas, posta_items, posta_mensajes, posta_guardados, posta_adhesiones, posta_reportes, plantillas, posta_borradores, posta_borrador_mensajes.

import {
	pgTable,
	uuid,
	text,
	boolean,
	timestamp,
	jsonb,
	doublePrecision,
	numeric,
	smallint,
	integer,
	index,
	uniqueIndex
} from 'drizzle-orm/pg-core';

// Catálogos base (0001).
export const roles = pgTable('roles', {
	id: uuid('id').primaryKey().defaultRandom(),
	name: text('name').notNull().unique(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});

export const sexes = pgTable('sexes', {
	id: uuid('id').primaryKey().defaultRandom(),
	name: text('name').notNull().unique(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});

export const deviceTypes = pgTable('device_types', {
	id: uuid('id').primaryKey().defaultRandom(),
	name: text('name').notNull().unique(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});

export const categorias = pgTable('categorias', {
	id: uuid('id').primaryKey().defaultRandom(),
	slug: text('slug').notNull().unique(),
	labelEs: text('label_es').notNull(),
	labelEn: text('label_en').notNull(),
	accentHex: text('accent_hex').notNull(),
	icon: text('icon').notNull(),
	sortOrder: smallint('sort_order').notNull().default(0),
	active: boolean('active').notNull().default(true),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});

export const zones = pgTable('zones', {
	id: uuid('id').primaryKey().defaultRandom(),
	code: text('code').notNull().unique(),
	name: text('name').notNull().unique(),
	kind: text('kind').notNull().default('ciudad'),
	country: text('country').notNull().default('AR'),
	boundary: jsonb('boundary'),
	source: text('source').notNull(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});

// Identidad y sesiones (0001 + 0002 refresh_tokens).
export const users = pgTable('users', {
	id: uuid('id').primaryKey().defaultRandom(),
	username: text('username').notNull().unique(),
	passHash: text('pass_hash').notNull(),
	email: text('email').notNull().unique(),
	vemail: text('vemail').unique(),
	phone: text('phone').unique(),
	vphone: text('vphone').unique(),
	roleId: uuid('role_id')
		.notNull()
		.references(() => roles.id),
	fotoUrl: text('foto_url'),
	bio: text('bio'),
	tipoCuenta: text('tipo_cuenta').notNull().default('persona'),
	sexId: uuid('sex_id').references(() => sexes.id),
	deleted: boolean('deleted').notNull().default(false),
	deletedAt: timestamp('deleted_at', { withTimezone: true }),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
});

export const userNames = pgTable('user_names', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	kind: text('kind').notNull(),
	name: text('name').notNull(),
	position: smallint('position').notNull()
});

export const userAtributos = pgTable(
	'user_atributos',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		clave: text('clave').notNull(),
		valor: text('valor').notNull(),
		visible: boolean('visible').notNull().default(true),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [uniqueIndex('uq_user_atributos_user_clave').on(t.userId, t.clave)]
);

export const devices = pgTable('devices', {
	id: uuid('id').primaryKey().defaultRandom(),
	deviceTypeId: uuid('device_type_id')
		.notNull()
		.references(() => deviceTypes.id),
	fingerprintHash: text('fingerprint_hash').notNull().unique(),
	lastIp: text('last_ip'),
	lastUserAgent: text('last_user_agent'),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow()
});

export const sessions = pgTable(
	'sessions',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		deviceId: uuid('device_id')
			.notNull()
			.references(() => devices.id, { onDelete: 'cascade' }),
		tokenHash: text('token_hash').notNull().unique(),
		refreshTokenHash: text('refresh_token_hash').unique(),
		ip: text('ip'),
		userAgent: text('user_agent'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		revokedAt: timestamp('revoked_at', { withTimezone: true })
	},
	(t) => [
		index('idx_sessions_user').on(t.userId),
		uniqueIndex('uq_sessions_active_user_device').on(t.userId, t.deviceId)
	]
);

export const refreshTokens = pgTable(
	'refresh_tokens',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		tokenHash: text('token_hash').notNull().unique(),
		familia: uuid('familia').notNull(),
		emitidoAt: timestamp('emitido_at', { withTimezone: true }).notNull().defaultNow(),
		expiraAt: timestamp('expira_at', { withTimezone: true }).notNull(),
		usadoAt: timestamp('usado_at', { withTimezone: true }),
		revocadoAt: timestamp('revocado_at', { withTimezone: true })
	},
	(t) => [index('idx_refresh_familia').on(t.familia)]
);

export const userTokens = pgTable('user_tokens', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	kind: text('kind').notNull(),
	tokenHash: text('token_hash').notNull().unique(),
	payload: text('payload'),
	expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
	usedAt: timestamp('used_at', { withTimezone: true }),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});

// Postas y contenidos (0001).
export const postas = pgTable(
	'postas',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		authorId: uuid('author_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		categoriaId: uuid('categoria_id')
			.notNull()
			.references(() => categorias.id),
		titulo: text('titulo').notNull(),
		cuerpo: text('cuerpo').notNull().default(''),
		tag: text('tag'),
		foto: text('foto'),
		lat: doublePrecision('lat'),
		lng: doublePrecision('lng'),
		zone: text('zone'),
		posX: doublePrecision('pos_x'),
		posY: doublePrecision('pos_y'),
		reglaResolucion: text('regla_resolucion').notNull().default('expira'),
		resolved: boolean('resolved').notNull().default(false),
		resolvedBy: uuid('resolved_by').references(() => users.id, { onDelete: 'set null' }),
		deleted: boolean('deleted').notNull().default(false),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
		expiresAt: timestamp('expires_at', { withTimezone: true }),
		estilo: jsonb('estilo').notNull().default({}),
		vistas: integer('vistas').notNull().default(0),
		precio: text('precio'),
		lugar: text('lugar'),
		flexPrice: boolean('flex_price').notNull().default(false),
		disponible: boolean('disponible').notNull().default(true)
	},
	(t) => [index('idx_postas_author').on(t.authorId)]
);

export const postaItems = pgTable('posta_items', {
	id: uuid('id').primaryKey().defaultRandom(),
	postaId: uuid('posta_id')
		.notNull()
		.references(() => postas.id, { onDelete: 'cascade' }),
	kind: text('kind').notNull(),
	label: text('label'),
	data: jsonb('data').notNull().default({}),
	position: smallint('position').notNull(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});

export const postaMensajes = pgTable('posta_mensajes', {
	id: uuid('id').primaryKey().defaultRandom(),
	postaId: uuid('posta_id')
		.notNull()
		.references(() => postas.id, { onDelete: 'cascade' }),
	authorId: uuid('author_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	cuerpo: text('cuerpo').notNull(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});

export const postaGuardados = pgTable(
	'posta_guardados',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		postaId: uuid('posta_id')
			.notNull()
			.references(() => postas.id, { onDelete: 'cascade' }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [uniqueIndex('uq_posta_guardados_user_posta').on(t.userId, t.postaId)]
);

export const postaAdhesiones = pgTable(
	'posta_adhesiones',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		postaId: uuid('posta_id')
			.notNull()
			.references(() => postas.id, { onDelete: 'cascade' }),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		tipo: text('tipo').notNull(),
		monto: numeric('monto'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [uniqueIndex('uq_posta_adhesiones_posta_user_tipo').on(t.postaId, t.userId, t.tipo)]
);

export const postaReportes = pgTable(
	'posta_reportes',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		postaId: uuid('posta_id')
			.notNull()
			.references(() => postas.id, { onDelete: 'cascade' }),
		reporterId: uuid('reporter_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		motivo: text('motivo').notNull(),
		estado: text('estado').notNull().default('pendiente'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [uniqueIndex('uq_posta_reportes_posta_reporter').on(t.postaId, t.reporterId)]
);

export const plantillas = pgTable('plantillas', {
	id: uuid('id').primaryKey().defaultRandom(),
	categoriaId: uuid('categoria_id')
		.notNull()
		.unique()
		.references(() => categorias.id, { onDelete: 'cascade' }),
	esquema: jsonb('esquema').notNull(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});

// Borradores del agente conversacional (0001).
export const postaBorradores = pgTable('posta_borradores', {
	id: uuid('id').primaryKey().defaultRandom(),
	autorId: uuid('autor_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	estado: text('estado').notNull().default('pendiente'),
	contenido: jsonb('contenido').notNull().default({}),
	postaResultanteId: uuid('posta_resultante_id').references(() => postas.id, {
		onDelete: 'set null'
	}),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
});

export const postaBorradorMensajes = pgTable('posta_borrador_mensajes', {
	id: uuid('id').primaryKey().defaultRandom(),
	borradorId: uuid('borrador_id')
		.notNull()
		.references(() => postaBorradores.id, { onDelete: 'cascade' }),
	rol: text('rol').notNull(),
	contenido: text('contenido').notNull(),
	position: smallint('position').notNull(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});
