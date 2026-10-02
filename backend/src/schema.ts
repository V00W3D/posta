// TYPE: Declarative/Data
// ROLE: Schema Drizzle fuente de verdad de las tablas (DDL vía drizzle/ + db:migrate).
// RESPONSIBILITY: Declarar las 15 tablas del dominio para tipar queries y generar migraciones.
// DEFINES: roles, sexes, categorias, zones, users, user_names, user_atributos, tokens, parcelas, grupos, grupo_miembros, postas, posta_items, posta_mensajes, posta_interacciones, posta_reportes, reportes, plantillas, rate_contadores, idem_claves.
// NOTA FUND-07: posta_borradores y posta_borrador_mensajes se eliminaron (sin uso, sin asistente de IA);
// NOTA POST-03: pos_x/pos_y de postas se eliminaron con PATCH /postas/:id/posicion (legado del tablero).
// NOTA FUND-08: posta_guardados y posta_adhesiones se unificaron en posta_interacciones (0011).
// NOTA FUND-07: posta_borradores y posta_borrador_mensajes se eliminaron (sin uso, sin asistente de IA);
// NOTA POST-03: pos_x/pos_y de postas se eliminaron con PATCH /postas/:id/posicion (legado del tablero).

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
	bigint,
	index,
	primaryKey,
	uniqueIndex
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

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

// Catálogos base (0001; device_types se eliminó en 0010: ip/user_agent viven en tokens).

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

// Identidad y tokens únicos (0001 + 0010 tokens).
// Unicidad case-insensitive (AUTH-01): además del UNIQUE exacto, índices
// únicos sobre lower(username) y lower(email) para que la carrera con
// distinta capitalización termine en 409, no en 500.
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
	// PRIV-01: publico|seguidores|privado (default publico; reversible 0017).
	visibilidad: text('visibilidad').notNull().default('publico'),
	// AUTH-12: 'voluntaria' (DELETE /me, restaurable 30d) | 'admin' (DELETE /admin/users/:id, no se restaura sola) | null.
	bajaMotivo: text('baja_motivo'),
	// MOD-02: suspensión temporal (reversible 0021). Con plazo vigente no inicia
	// sesión (403 solo con clave correcta) ni conserva sesiones; la parcela sigue.
	suspendidoHasta: timestamp('suspendido_hasta', { withTimezone: true }),
	suspensionMotivo: text('suspension_motivo'),
	// LEG-01: versión de legales aceptada + cuándo (null = debe aceptar).
	terminosVersion: text('terminos_version'),
	terminosAt: timestamp('terminos_at', { withTimezone: true }),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, (t) => [
	uniqueIndex('uq_users_username_ci').on(sql`lower(${t.username})`),
	uniqueIndex('uq_users_email_ci').on(sql`lower(${t.email})`)
]);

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
		// GRUP-01 no existe: owner preparado nullable sin uso (hoy siempre usuario dueño = user_id).
		ownerTipo: text('owner_tipo'),
		ownerId: uuid('owner_id'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [uniqueIndex('uq_user_atributos_user_clave').on(t.userId, t.clave)]
);

// Sesiones, verificación y recovery en una sola tabla (0010).
export const tokens = pgTable(
	'tokens',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		kind: text('kind').notNull(),
		tokenHash: text('token_hash').notNull(),
		familyId: uuid('family_id'),
		persistente: boolean('persistente').notNull().default(false),
		payload: text('payload'),
		intentos: smallint('intentos').notNull().default(0),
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
		disponible: boolean('disponible').notNull().default(true),
		// PRIV-01: publica|seguidores|cercanos|grupo|solo_yo (default publica; reversible 0017).
		visibilidad: text('visibilidad').notNull().default('publica'),
		grupoId: uuid('grupo_id').references(() => grupos.id, { onDelete: 'set null' })
	},
	(t) => [index('idx_postas_author').on(t.authorId), index('idx_postas_grupo').on(t.grupoId)]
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

export const postaMensajes = pgTable('mensajes', {
	id: uuid('id').primaryKey().defaultRandom(),
	contextoTipo: text('contexto_tipo').notNull().default('posta'),
	contextoId: uuid('contexto_id').notNull(),
	authorId: uuid('author_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	cuerpo: text('cuerpo').notNull(),
	// SOC-05: tabla única (posta|directo|grupo); posta usa contexto_id=posta.id,
	// directo usa contexto_id=conversacion.id. MOD-02: deleted oculta sin borrar.
	editadoAt: timestamp('editado_at', { withTimezone: true }),
	deleted: boolean('deleted').notNull().default(false),
	deletedAt: timestamp('deleted_at', { withTimezone: true }),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, (t) => [index('idx_mensajes_ctx_created').on(t.contextoTipo, t.contextoId, t.createdAt, t.id)]);

// SOC-05: directos entre dos usuarios (par ordenado a_id<b_id, único).
export const conversaciones = pgTable(
	'conversaciones',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		aId: uuid('a_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
		bId: uuid('b_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
		ultimoMensajeAt: timestamp('ultimo_mensaje_at', { withTimezone: true }).notNull().defaultNow(),
		solicitadaPor: uuid('solicitada_por').references(() => users.id, { onDelete: 'cascade' }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [uniqueIndex('uq_conversaciones_par').on(t.aId, t.bId)]
);

export const conversacionLecturas = pgTable(
	'conversacion_lecturas',
	{
		conversacionId: uuid('conversacion_id').notNull().references(() => conversaciones.id, { onDelete: 'cascade' }),
		userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
		leidoHasta: timestamp('leido_hasta', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [primaryKey({ columns: [t.conversacionId, t.userId] })]
);

export const conversacionEstado = pgTable(
	'conversacion_estado',
	{
		conversacionId: uuid('conversacion_id').notNull().references(() => conversaciones.id, { onDelete: 'cascade' }),
		userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
		silenciada: boolean('silenciada').notNull().default(false),
		oculta: boolean('oculta').notNull().default(false)
	},
	(t) => [primaryKey({ columns: [t.conversacionId, t.userId] })]
);

// Interacciones unificadas (FUND-08): tipo `guardado` | `adhesion:<tipo>` |
// `reaccion:<tipo>`; monto solo con adhesion:ofrecer; único (posta, usuario, tipo).
export type TipoInteraccion = string;

export const postaInteracciones = pgTable(
	'posta_interacciones',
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
	(t) => [uniqueIndex('uq_posta_interacciones_posta_user_tipo').on(t.postaId, t.userId, t.tipo)]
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

// Tabla única de reportes (MOD-01): absorbe posta_reportes (0019 la puebla).
// objeto_tipo posta|perfil|grupo|mensaje; objeto_id es el id del objeto (uuid);
// reportero_id el denunciante; motivo del enum compartido; detalle opcional ≤200;
// único (objeto_tipo, objeto_id, reportero_id). posta_reportes se conserva para
// el endpoint viejo hasta migrar el cliente.
export const reportes = pgTable(
	'reportes',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		objetoTipo: text('objeto_tipo').notNull(),
		objetoId: uuid('objeto_id').notNull(),
		reporterId: uuid('reporter_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		motivo: text('motivo').notNull(),
		detalle: text('detalle'),
		estado: text('estado').notNull().default('pendiente'),
		// MOD-02: quién, cuándo y qué acción cerró el reporte (reversible 0021).
		resueltoPor: uuid('resuelto_por').references(() => users.id, { onDelete: 'set null' }),
		resueltoAt: timestamp('resuelto_at', { withTimezone: true }),
		accion: text('accion'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [uniqueIndex('uq_reportes_objeto_reporter').on(t.objetoTipo, t.objetoId, t.reporterId)]
);

// POST-02: una fila por visitante cada 24h (visitante = u:<userId> o ip:<hmac>;
// la IP jamás va en claro). Si insertar falla por único, la vista ya contó.
export const postaVistas = pgTable(
	'posta_vistas',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		postaId: uuid('posta_id')
			.notNull()
			.references(() => postas.id, { onDelete: 'cascade' }),
		visitante: text('visitante').notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [uniqueIndex('uq_posta_vistas_posta_visitante').on(t.postaId, t.visitante)]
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

// Parcelas persistentes de la ciudad (MAPA-01): cada caja aloja un ocupante.
// Grilla sin ancho fijo: x/y crecen sin tope (sin COLUMNAS fijas en DB).
export const parcelas = pgTable(
	'parcelas',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		x: integer('x').notNull(),
		y: integer('y').notNull(),
		ocupanteTipo: text('ocupante_tipo').notNull().default('usuario'),
		// GRUP-01: sin FK a users (el ocupante puede ser un grupo; lo dice ocupante_tipo).
		ocupanteId: uuid('ocupante_id'),
		estado: text('estado').notNull().default('ocupada'),
		asignadaAt: timestamp('asignada_at', { withTimezone: true }).notNull().defaultNow(),
		liberadaAt: timestamp('liberada_at', { withTimezone: true })
	},
	(t) => [
		uniqueIndex('uq_parcelas_xy').on(t.x, t.y),
		uniqueIndex('uq_parcelas_ocupante').on(t.ocupanteTipo, t.ocupanteId),
		index('idx_parcelas_xy').on(t.x, t.y),
		index('idx_parcelas_estado').on(t.estado)
	]
);

// Contador de la grilla (MAPA-01): una sola fila (id=1); proximo = próximo x
// libre de la fila y=0. El UPDATE ... RETURNING serializa altas concurrentes
// con el lock de fila (sin asesora ni LOCK TABLE).
export const ciudadSeq = pgTable('ciudad_seq', {
	id: smallint('id').primaryKey().default(1),
	proximo: integer('proximo').notNull().default(0)
});

// Grupos con caja propia (GRUP-01): el nombre sí es visible (comentario,
// decisión del dueño: a diferencia de las cajas de usuarios). PRIV-01 no
// existe: sin columna de visibilidad (comentario, no rama).
export const grupos = pgTable(
	'grupos',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		slug: text('slug').notNull().unique(),
		nombre: text('nombre').notNull(),
		bio: text('bio'),
		fotoUrl: text('foto_url'),
		tipo: text('tipo').notNull().default('comunidad'),
		creadoPor: uuid('creado_por').references(() => users.id, { onDelete: 'set null' }),
		// PRIV-01: publico|privado (default publico; reversible 0017).
		visibilidad: text('visibilidad').notNull().default('publico'),
		deleted: boolean('deleted').notNull().default(false),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [uniqueIndex('uq_grupos_slug_ci').on(sql`lower(${t.slug})`)]
);

// Miembros del grupo (GRUP-02: rol owner|admin|miembro, estado activo|invitado|solicitud;
// único (grupo_id, user_id); checks en migración 0006).
export const grupoMiembros = pgTable(
	'grupo_miembros',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		grupoId: uuid('grupo_id')
			.notNull()
			.references(() => grupos.id, { onDelete: 'cascade' }),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		rol: text('rol').notNull().default('miembro'),
		estado: text('estado').notNull().default('activo'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [uniqueIndex('uq_grupo_miembros_grupo_user').on(t.grupoId, t.userId)]
);

// Ajustes de privacidad y avisos (PRIV-02): user_id PK, valores jsonb (esquema en shared/ajustes.ts).
export const userAjustes = pgTable('user_ajustes', {
	userId: uuid('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
	valores: jsonb('valores').notNull().default({}),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
});

// Vínculos entre usuarios (SOC-01): sigue|cercano|bloqueo|silencio,
// pendiente|aceptado; único (origen, destino, tipo); CHECK sin autoseguimiento.
export const vinculos = pgTable(
	'vinculos',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		origenId: uuid('origen_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		destinoId: uuid('destino_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		tipo: text('tipo').notNull(),
		estado: text('estado').notNull().default('aceptado'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		uniqueIndex('uq_vinculos_origen_destino_tipo').on(t.origenId, t.destinoId, t.tipo),
		index('idx_vinculos_destino_tipo_estado').on(t.destinoId, t.tipo, t.estado)
	]
);

// Notificaciones (SOC-06): un aviso por destinatario con actor y objeto
// opcionales; agrupa_clave junta avisos parecidos ("3 se sumaron").
// Retención 90 días: la purga la hará el job de INFRA-02 (pendiente).
export const notificaciones = pgTable(
	'notificaciones',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		tipo: text('tipo').notNull(),
		actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
		objetoTipo: text('objeto_tipo'),
		objetoId: text('objeto_id'),
		agrupaClave: text('agrupa_clave'),
		leidaAt: timestamp('leida_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('idx_notif_user_leida_created').on(t.userId, t.leidaAt, t.createdAt)]
);

// Medios subidos (MED-01): fotos propias reencodadas a WebP sin EXIF.
// hash sha256 del original deduplica; usado_por marca consumo; huérfanos
// (>24h sin uso) los purga el job de INFRA-02 (pendiente).
export const medios = pgTable(
	'medios',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		ownerId: uuid('owner_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		hash: text('hash').notNull().unique(),
		bytes: integer('bytes').notNull(),
		ancho: integer('ancho').notNull(),
		alto: integer('alto').notNull(),
		usadoPor: text('usado_por').notNull().default(''),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('idx_medios_owner').on(t.ownerId)]
);

// Contadores compartidos (INFRA-03, 0024): rate-limit e idempotencia entre instancias.
// rate_contadores cuenta ventanas (nombre+clave); idem_claves guarda respuestas (user+key, 24h).
export const rateContadores = pgTable('rate_contadores', {
	nombre: text('nombre').notNull(),
	clave: text('clave').notNull(),
	n: integer('n').notNull().default(1),
	inicioMs: bigint('inicio_ms', { mode: 'number' }).notNull()
});

export const idemClaves = pgTable('idem_claves', {
	userId: text('user_id').notNull(),
	key: text('key').notNull(),
	cuerpo: text('cuerpo').notNull(),
	location: text('location'),
	status: integer('status').notNull(),
	huella: text('huella'),
	creadaMs: bigint('creada_ms', { mode: 'number' }).notNull()
});

// Auditoría de acciones administrativas (MOD-03): solo inserción, sin
// endpoint de edición/borrado. Retención mínima 1 año (limpiarAuditoria en api/jobs/tasks.ts).
export const auditoria = pgTable(
	'auditoria',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
		accion: text('accion').notNull(),
		objetoTipo: text('objeto_tipo'),
		objetoId: text('objeto_id'),
		detalle: jsonb('detalle'),
		ip: text('ip'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		index('idx_auditoria_accion_created').on(t.accion, t.createdAt),
		index('idx_auditoria_actor_created').on(t.actorId, t.createdAt),
		index('idx_auditoria_created').on(t.createdAt)
	]
);
