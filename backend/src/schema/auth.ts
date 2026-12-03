// TYPE: Declarative/Data
// ROLE: Tablas Drizzle del dominio auth (identidad, credenciales, sesiones y ajustes de cuenta).
// RESPONSIBILITY: Declarar las tablas para tipar queries; el DDL versionado vive en drizzle/.
// DEFINES: roles, sexes, users, userNames, userAttributes, tokens, userSettings.
//
// Frontera de nombres: propiedades y columnas van en español, y la propiedad
// es el camelCase de la columna (tipoCuenta: text('tipo_cuenta')), así que se
// lee sin traducir nada.


import { boolean, customType, index, jsonb, pgTable, primaryKey, smallint, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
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

/** Columna tsvector generada (DDL en drizzle/; el ORM nunca la escribe, solo la lee el SQL crudo). */
export const tsvector = customType<{ data: string; driverData: string }>({ dataType: () => 'tsvector' });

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
	roleId: uuid('role_id')
		.notNull()
		.references(() => roles.id),
	fotoUrl: text('foto_url'),
	bio: text('bio'),
	tipoCuenta: text('tipo_cuenta').notNull().default('persona'),
	sexId: uuid('sex_id').references(() => sexes.id),
	deleted: boolean('deleted').notNull().default(false),
	deletedAt: timestamp('deleted_at', { withTimezone: true }),
	// PRIV-01: publico|seguidores|privado (default publico; reversible 0017).
	visibilidad: text('visibilidad').notNull().default('publico'),
	// AUTH-12: 'voluntaria' (DELETE /me, restaurable 30d) | 'admin' (DELETE /admin/users/:id, no se restaura sola) | null.
	bajaMotivo: text('baja_motivo'),
	// MOD-02: suspensión temporal (reversible 0021). Con plazo vigente no inicia
	// sesión (403 solo con clave correcta) ni conserva sesiones.
	suspendidoHasta: timestamp('suspendido_hasta', { withTimezone: true }),
	suspensionMotivo: text('suspension_motivo'),
	// LEG-01: versión de legales aceptada + cuándo (null = debe aceptar).
	terminosVersion: text('terminos_version'),
	terminosAt: timestamp('terminos_at', { withTimezone: true }),
	// 2FA-01: secreto TOTP (null = no configurado) + bandera de exigencia en login.
	totpSecreto: text('totp_secreto'),
	totpActivo: boolean('totp_activo').notNull().default(false),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
	// FT-01: tsvector generado username+bio para búsqueda full-text (0052).
	busqueda: tsvector('busqueda')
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

/**
 * Emparejamiento por QR: un navegador pide entrar y un dispositivo con sesión
 * lo autoriza. El código caduca en minutos y se consume una sola vez.
 */
export const pareos = pgTable('pareos', {
	id: uuid('id').primaryKey().default(sql`uuidv7()`),
	codigo: text('codigo').notNull().unique(),
	estado: text('estado').notNull().default('pendiente'),
	personaId: uuid('persona_id').references(() => users.id, { onDelete: 'cascade' }),
	ip: text('ip'),
	agente: text('agente'),
	expiraEn: timestamp('expira_en', { withTimezone: true }).notNull(),
	creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow()
});
