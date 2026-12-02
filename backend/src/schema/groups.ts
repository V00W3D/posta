// TYPE: Declarative/Data
// ROLE: Tablas Drizzle del dominio groups (grupos y membresías).
// RESPONSIBILITY: Declarar las tablas para tipar queries; el DDL versionado vive en drizzle/.
// DEFINES: groups, groupMembers.
//
// Frontera de nombres: la propiedad de TypeScript va en inglés y la columna
// SQL en español; la correspondencia está escrita en la misma línea
// (accountType: text('tipo_cuenta')), así que se lee sin traducir nada.


import { boolean, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { tsvector, users } from './auth.ts';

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
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
		// FT-01: tsvector generado del nombre para búsqueda full-text (0052).
		searchVector: tsvector('busqueda')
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
