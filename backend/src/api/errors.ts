// TYPE: Functional
// ROLE: Error mapping: PG codes, valibot issues and HTTP handlers.
// RESPONSIBILITY: DB/validation error translation into HTTP errors.
// DEFINES: ver marcadores por bloque.
import { log } from '../api/telemetry.ts';
import { isFieldError } from '../contracts/index.ts';
import { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';

// ── pgcodes.ts:  Tabla completa de códigos SQLSTATE de PostgreSQL. ──
/** Códigos SQLSTATE oficiales, por clase. Solo nombres: el mapeo vive en _db-errors.ts. */
export const PG_CODES = {
	// Class 00 — Successful Completion
	SUCCESSFUL_COMPLETION: '00000',
	// Class 01 — Warning
	WARNING: '01000',
	DYNAMIC_RESULT_SETS_RETURNED: '0100C',
	IMPLICIT_ZERO_BIT_PADDING: '01008',
	NULL_VALUE_ELIMINATED_IN_SET_FUNCTION: '01003',
	PRIVILEGE_NOT_GRANTED: '01007',
	PRIVILEGE_NOT_REVOKED: '01006',
	STRING_DATA_RIGHT_TRUNCATION: '01004',
	DEPRECATED_FEATURE: '01P01',
	// Class 02 — No Data
	NO_DATA: '02000',
	NO_ADDITIONAL_DYNAMIC_RESULT_SETS_RETURNED: '02001',
	// Class 03 — SQL Statement Not Yet Complete
	SQL_STATEMENT_NOT_YET_COMPLETE: '03000',
	// Class 08 — Connection Exception
	CONNECTION_EXCEPTION: '08000',
	CONNECTION_DOES_NOT_EXIST: '08003',
	CONNECTION_FAILURE: '08006',
	SQLCLIENT_UNABLE_TO_ESTABLISH_SQLCONNECTION: '08001',
	SQLSERVER_REJECTED_ESTABLISHMENT_OF_SQLCONNECTION: '08004',
	TRANSACTION_RESOLUTION_UNKNOWN: '08007',
	PROTOCOL_VIOLATION: '08P01',
	// Class 09 — Triggered Action Exception
	TRIGGERED_ACTION_EXCEPTION: '09000',
	// Class 0A — Feature Not Supported
	FEATURE_NOT_SUPPORTED: '0A000',
	// Class 0B — Invalid Transaction Initiation
	INVALID_TRANSACTION_INITIATION: '0B000',
	// Class 0F — Locator Exception
	LOCATOR_EXCEPTION: '0F000',
	INVALID_LOCATOR_SPECIFICATION: '0F001',
	// Class 0L — Invalid Grantor
	INVALID_GRANTOR: '0L000',
	INVALID_GRANT_OPERATION: '0LP01',
	// Class 0P — Invalid Role Specification
	INVALID_ROLE_SPECIFICATION: '0P000',
	// Class 0Z — Diagnostics Exception
	DIAGNOSTICS_EXCEPTION: '0Z000',
	STACKED_DIAGNOSTICS_ACCESSED_WITHOUT_ACTIVE_HANDLER: '0Z002',
	// Class 20 — Case Not Found
	CASE_NOT_FOUND: '20000',
	// Class 21 — Cardinality Violation
	CARDINALITY_VIOLATION: '21000',
	// Class 22 — Data Exception
	DATA_EXCEPTION: '22000',
	ARRAY_SUBSCRIPT_ERROR: '2202E',
	CHARACTER_NOT_IN_REPERTOIRE: '22021',
	DATETIME_FIELD_OVERFLOW: '22008',
	DIVISION_BY_ZERO: '22012',
	ERROR_IN_ASSIGNMENT: '22005',
	ESCAPE_CHARACTER_CONFLICT: '2200B',
	INDICATOR_OVERFLOW: '22022',
	INTERVAL_FIELD_OVERFLOW: '22015',
	INVALID_ARGUMENT_FOR_LOGARITHM: '2201E',
	INVALID_ARGUMENT_FOR_NTILE_FUNCTION: '22014',
	INVALID_ARGUMENT_FOR_NTH_VALUE_FUNCTION: '22016',
	INVALID_ARGUMENT_FOR_POWER_FUNCTION: '2201F',
	INVALID_ARGUMENT_FOR_WIDTH_BUCKET_FUNCTION: '2201G',
	INVALID_CHARACTER_VALUE_FOR_CAST: '22018',
	INVALID_DATETIME_FORMAT: '22007',
	INVALID_ESCAPE_CHARACTER: '22019',
	INVALID_ESCAPE_OCTET: '2200D',
	INVALID_ESCAPE_SEQUENCE: '22025',
	NONSTANDARD_USE_OF_ESCAPE_CHARACTER: '22P06',
	INVALID_INDICATOR_PARAMETER_VALUE: '22010',
	INVALID_PARAMETER_VALUE: '22023',
	INVALID_PRECEDING_OR_FOLLOWING_SIZE: '22013',
	INVALID_REGULAR_EXPRESSION: '2201B',
	INVALID_ROW_COUNT_IN_LIMIT_CLAUSE: '2201W',
	INVALID_ROW_COUNT_IN_RESULT_OFFSET_CLAUSE: '2201X',
	INVALID_TABLESAMPLE_ARGUMENT: '2202H',
	INVALID_TABLESAMPLE_REPEAT: '2202G',
	INVALID_TIME_ZONE_DISPLACEMENT_VALUE: '22009',
	INVALID_USE_OF_ESCAPE_CHARACTER: '2200C',
	MOST_SPECIFIC_TYPE_MISMATCH: '2200G',
	NULL_VALUE_NOT_ALLOWED: '22004',
	NULL_VALUE_NO_INDICATOR_PARAMETER: '22002',
	NUMERIC_VALUE_OUT_OF_RANGE: '22003',
	SEQUENCE_GENERATOR_LIMIT_EXCEEDED: '2200H',
	STRING_DATA_LENGTH_MISMATCH: '22026',
	STRING_DATA_RIGHT_TRUNCATION_22: '22001',
	SUBSTRING_ERROR: '22011',
	TRIM_ERROR: '22027',
	UNTERMINATED_C_STRING: '22024',
	ZERO_LENGTH_CHARACTER_STRING: '2200F',
	FLOATING_POINT_EXCEPTION: '22P01',
	INVALID_TEXT_REPRESENTATION: '22P02',
	INVALID_BINARY_REPRESENTATION: '22P03',
	BAD_COPY_FILE_FORMAT: '22P04',
	UNTRANSLATABLE_CHARACTER: '22P05',
	NOT_AN_XML_DOCUMENT: '2200L',
	INVALID_XML_DOCUMENT: '2200M',
	INVALID_XML_CONTENT: '2200N',
	INVALID_XML_COMMENT: '2200S',
	INVALID_XML_PROCESSING_INSTRUCTION: '2200T',
	DUPLICATE_JSON_OBJECT_KEY_VALUE: '22030',
	INVALID_ARGUMENT_FOR_SQL_JSON_DATETIME_FUNCTION: '22031',
	INVALID_JSON_TEXT: '22032',
	INVALID_SQL_JSON_SUBSCRIPT: '22033',
	MORE_THAN_ONE_SQL_JSON_ITEM: '22034',
	NO_SQL_JSON_ITEM: '22035',
	NON_NUMERIC_SQL_JSON_ITEM: '22036',
	NON_UNIQUE_KEYS_IN_A_JSON_OBJECT: '22037',
	SINGLETON_SQL_JSON_ITEM_REQUIRED: '22038',
	SQL_JSON_ARRAY_NOT_FOUND: '22039',
	SQL_JSON_MEMBER_NOT_FOUND: '2203A',
	SQL_JSON_NUMBER_NOT_FOUND: '2203B',
	SQL_JSON_OBJECT_NOT_FOUND: '2203C',
	TOO_MANY_JSON_ARRAY_ELEMENTS: '2203D',
	TOO_MANY_JSON_OBJECT_MEMBERS: '2203E',
	SQL_JSON_SCALAR_REQUIRED: '2203F',
	SQL_JSON_ITEM_CANNOT_BE_CAST_TO_TARGET_TYPE: '2203G',
	// Class 23 — Integrity Constraint Violation
	INTEGRITY_CONSTRAINT_VIOLATION: '23000',
	RESTRICT_VIOLATION: '23001',
	NOT_NULL_VIOLATION: '23502',
	FOREIGN_KEY_VIOLATION: '23503',
	UNIQUE_VIOLATION: '23505',
	CHECK_VIOLATION: '23514',
	EXCLUSION_VIOLATION: '23P01',
	// Class 24 — Invalid Cursor State
	INVALID_CURSOR_STATE: '24000',
	// Class 25 — Invalid Transaction State
	INVALID_TRANSACTION_STATE: '25000',
	ACTIVE_SQL_TRANSACTION: '25001',
	BRANCH_TRANSACTION_ALREADY_ACTIVE: '25002',
	HELD_CURSOR_REQUIRES_SAME_ISOLATION_LEVEL: '25008',
	INAPPROPRIATE_ACCESS_MODE_FOR_BRANCH_TRANSACTION: '25003',
	INAPPROPRIATE_ISOLATION_LEVEL_FOR_BRANCH_TRANSACTION: '25004',
	NO_ACTIVE_SQL_TRANSACTION_FOR_BRANCH_TRANSACTION: '25005',
	READ_ONLY_SQL_TRANSACTION: '25006',
	SCHEMA_AND_DATA_STATEMENT_MIXING_NOT_SUPPORTED: '25007',
	NO_ACTIVE_SQL_TRANSACTION_25: '25P01',
	IN_FAILED_SQL_TRANSACTION: '25P02',
	IDLE_IN_TRANSACTION_SESSION_TIMEOUT: '25P03',
	TRANSACTION_TIMEOUT_25: '25P04',
	// Class 26 — Invalid SQL Statement Name
	INVALID_SQL_STATEMENT_NAME: '26000',
	// Class 27 — Triggered Data Change Violation
	TRIGGERED_DATA_CHANGE_VIOLATION: '27000',
	// Class 28 — Invalid Authorization Specification
	INVALID_AUTHORIZATION_SPECIFICATION: '28000',
	INVALID_PASSWORD: '28P01',
	// Class 2B — Dependent Privilege Descriptors Still Exist
	DEPENDENT_PRIVILEGE_DESCRIPTORS_STILL_EXIST: '2B000',
	DEPENDENT_OBJECTS_STILL_EXIST: '2BP01',
	// Class 2D — Invalid Transaction Termination
	INVALID_TRANSACTION_TERMINATION: '2D000',
	// Class 2F — SQL Routine Exception
	SQL_ROUTINE_EXCEPTION: '2F000',
	FUNCTION_EXECUTED_NO_RETURN_STATEMENT: '2F005',
	MODIFYING_SQL_DATA_NOT_PERMITTED_2F: '2F002',
	PROHIBITED_SQL_STATEMENT_ATTEMPTED_2F: '2F003',
	READING_SQL_DATA_NOT_PERMITTED_2F: '2F004',
	// Class 34 — Invalid Cursor Name
	INVALID_CURSOR_NAME: '34000',
	// Class 38 — External Routine Exception
	EXTERNAL_ROUTINE_EXCEPTION: '38000',
	CONTAINING_SQL_NOT_PERMITTED: '38001',
	MODIFYING_SQL_DATA_NOT_PERMITTED_38: '38002',
	PROHIBITED_SQL_STATEMENT_ATTEMPTED_38: '38003',
	READING_SQL_DATA_NOT_PERMITTED_38: '38004',
	// Class 39 — External Routine Invocation Exception
	EXTERNAL_ROUTINE_INVOCATION_EXCEPTION: '39000',
	INVALID_SQLSTATE_RETURNED: '39001',
	NULL_VALUE_NOT_ALLOWED_39: '39004',
	TRIGGER_PROTOCOL_VIOLATED: '39P01',
	SRF_PROTOCOL_VIOLATED: '39P02',
	EVENT_TRIGGER_PROTOCOL_VIOLATED: '39P03',
	// Class 3B — Savepoint Exception
	SAVEPOINT_EXCEPTION: '3B000',
	INVALID_SAVEPOINT_SPECIFICATION: '3B001',
	// Class 3D — Invalid Catalog Name
	INVALID_CATALOG_NAME: '3D000',
	// Class 3F — Invalid Schema Name
	INVALID_SCHEMA_NAME: '3F000',
	// Class 40 — Transaction Rollback
	TRANSACTION_ROLLBACK: '40000',
	TRANSACTION_INTEGRITY_CONSTRAINT_VIOLATION: '40002',
	SERIALIZATION_FAILURE: '40001',
	STATEMENT_COMPLETION_UNKNOWN: '40003',
	DEADLOCK_DETECTED: '40P01',
	// Class 42 — Syntax Error or Access Rule Violation
	SYNTAX_ERROR_OR_ACCESS_RULE_VIOLATION: '42000',
	SYNTAX_ERROR: '42601',
	INSUFFICIENT_PRIVILEGE: '42501',
	CANNOT_COERCE: '42846',
	GROUPING_ERROR: '42803',
	WINDOWING_ERROR: '42P20',
	INVALID_RECURSION: '42P19',
	INVALID_FOREIGN_KEY: '42830',
	INVALID_NAME: '42602',
	NAME_TOO_LONG: '42622',
	RESERVED_NAME: '42939',
	DATATYPE_MISMATCH: '42804',
	INDETERMINATE_DATATYPE: '42P18',
	COLLATION_MISMATCH: '42P21',
	INDETERMINATE_COLLATION: '42P22',
	WRONG_OBJECT_TYPE: '42809',
	GENERATED_ALWAYS: '428C9',
	UNDEFINED_COLUMN: '42703',
	UNDEFINED_FUNCTION: '42883',
	UNDEFINED_TABLE: '42P01',
	UNDEFINED_PARAMETER: '42P02',
	UNDEFINED_OBJECT: '42704',
	DUPLICATE_COLUMN: '42701',
	DUPLICATE_CURSOR: '42P03',
	DUPLICATE_DATABASE: '42P04',
	DUPLICATE_FUNCTION: '42723',
	DUPLICATE_PREPARED_STATEMENT: '42P05',
	DUPLICATE_SCHEMA: '42P06',
	DUPLICATE_TABLE: '42P07',
	DUPLICATE_ALIAS: '42712',
	DUPLICATE_OBJECT: '42710',
	AMBIGUOUS_COLUMN: '42702',
	AMBIGUOUS_FUNCTION: '42725',
	AMBIGUOUS_PARAMETER: '42P08',
	AMBIGUOUS_ALIAS: '42P09',
	INVALID_COLUMN_REFERENCE: '42P10',
	INVALID_COLUMN_DEFINITION: '42611',
	INVALID_CURSOR_DEFINITION: '42P11',
	INVALID_DATABASE_DEFINITION: '42P12',
	INVALID_FUNCTION_DEFINITION: '42P13',
	INVALID_PREPARED_STATEMENT_DEFINITION: '42P14',
	INVALID_SCHEMA_DEFINITION: '42P15',
	INVALID_TABLE_DEFINITION: '42P16',
	INVALID_OBJECT_DEFINITION: '42P17',
	// Class 44 — WITH CHECK OPTION Violation
	WITH_CHECK_OPTION_VIOLATION: '44000',
	// Class 53 — Insufficient Resources
	INSUFFICIENT_RESOURCES: '53000',
	DISK_FULL: '53100',
	OUT_OF_MEMORY_53: '53200',
	TOO_MANY_CONNECTIONS: '53300',
	CONFIGURATION_LIMIT_EXCEEDED: '53400',
	// Class 54 — Program Limit Exceeded
	PROGRAM_LIMIT_EXCEEDED: '54000',
	STATEMENT_TOO_COMPLEX: '54001',
	TOO_MANY_COLUMNS: '54011',
	TOO_MANY_ARGUMENTS: '54023',
	// Class 55 — Object Not In Prerequisite State
	OBJECT_NOT_IN_PREREQUISITE_STATE: '55000',
	OBJECT_IN_USE: '55006',
	CANT_CHANGE_RUNTIME_PARAM: '55P02',
	LOCK_NOT_AVAILABLE: '55P03',
	UNSAFE_NEW_ENUM_VALUE_USAGE: '55P04',
	// Class 57 — Operator Intervention
	OPERATOR_INTERVENTION: '57000',
	QUERY_CANCELED: '57014',
	ADMIN_SHUTDOWN: '57P01',
	CRASH_SHUTDOWN: '57P02',
	CANNOT_CONNECT_NOW: '57P03',
	DATABASE_DROPPED: '57P04',
	IDLE_SESSION_TIMEOUT: '57P05',
	// Class 58 — System Error (external to PG)
	SYSTEM_ERROR: '58000',
	IO_ERROR: '58030',
	UNDEFINED_FILE: '58P01',
	DUPLICATE_FILE: '58P02',
	FILE_NAME_TOO_LONG: '58P03',
	// Class F0 — Configuration File Error
	CONFIG_FILE_ERROR: 'F0000',
	LOCK_FILE_EXISTS: 'F0001',
	// Class HV — Foreign Data Wrapper Error (SQL/MED)
	FDW_ERROR: 'HV000',
	FDW_COLUMN_NAME_NOT_FOUND: 'HV005',
	FDW_DYNAMIC_PARAMETER_VALUE_NEEDED: 'HV002',
	FDW_FUNCTION_SEQUENCE_ERROR: 'HV010',
	FDW_INCONSISTENT_DESCRIPTOR_INFORMATION: 'HV021',
	FDW_INVALID_ATTRIBUTE_VALUE: 'HV024',
	FDW_INVALID_COLUMN_NAME: 'HV007',
	FDW_INVALID_COLUMN_NUMBER: 'HV008',
	FDW_INVALID_DATA_TYPE: 'HV004',
	FDW_INVALID_DATA_TYPE_DESCRIPTORS: 'HV006',
	FDW_INVALID_DESCRIPTOR_FIELD_IDENTIFIER: 'HV091',
	FDW_INVALID_HANDLE: 'HV00B',
	FDW_INVALID_OPTION_INDEX: 'HV00C',
	FDW_INVALID_OPTION_NAME: 'HV00D',
	FDW_INVALID_STRING_LENGTH_OR_BUFFER_LENGTH: 'HV090',
	FDW_INVALID_STRING_FORMAT: 'HV00A',
	FDW_INVALID_USE_OF_NULL_POINTER: 'HV009',
	FDW_TOO_MANY_HANDLES: 'HV014',
	FDW_OUT_OF_MEMORY: 'HV001',
	FDW_NO_SCHEMAS: 'HV00P',
	FDW_OPTION_NAME_NOT_FOUND: 'HV00J',
	FDW_REPLY_HANDLE: 'HV00K',
	FDW_SCHEMA_NOT_FOUND: 'HV00Q',
	FDW_TABLE_NOT_FOUND: 'HV00R',
	FDW_UNABLE_TO_CREATE_EXECUTION: 'HV00L',
	FDW_UNABLE_TO_CREATE_REPLY: 'HV00M',
	FDW_UNABLE_TO_ESTABLISH_CONNECTION: 'HV00N',
	// Class P0 — PL/pgSQL Error
	PLPGSQL_ERROR: 'P0000',
	RAISE_EXCEPTION: 'P0001',
	NO_DATA_FOUND: 'P0002',
	TOO_MANY_ROWS: 'P0003',
	ASSERT_FAILURE: 'P0004',
	// Class XX — Internal Error
	INTERNAL_ERROR: 'XX000',
	DATA_CORRUPTED: 'XX001',
	INDEX_CORRUPTED: 'XX002'
} as const;

// ── pgerrors.ts:  Traductor único de errores de base de datos a HTTP. ──
/**
 * Extrae el SQLSTATE del error aunque venga envuelto por Drizzle.
 * Drizzle mete el error crudo de postgres-js en `cause`, a veces anidado
 * dos veces (pool → driver → postgres); por eso se desenrolla hasta 3 niveles
 * en vez de leer solo el nivel de arriba. Sin código no hay mapeo posible.
 */
const sqlStateOf = (e: unknown): string => {
	let cur: unknown = e;
	// Hasta 3 niveles: el error útil suele estar en el primero o segundo.
	for (let i = 0; i < 3 && cur; i++) {
		const code = (cur as { code?: unknown })?.code;
		if (typeof code === 'string' && code !== '') return code;
		cur = (cur as { cause?: unknown })?.cause;
	}
	return '';
};

/**
 * Traduce un error de base a HTTP por clase SQLSTATE.
 * - 08 (conexión): 503, la base no responde; el cliente puede reintentar.
 * - 22 (dato): 400, el dato no tiene el tipo/forma que la columna pide.
 * - 23 (restricción): 409 si algo ya existe, 400 si una FK/nulo/check falla.
 *   El 23505 distingue username/email para mensajes útiles sin exponer filas.
 * - 25/40/55 (transacción): 409 reintentable, salvo deadlock (503).
 * - 28 (autorización): 401, como unas credenciales inválidas.
 * - 42 (sintaxis/reglas): 400, salvo privilegio (403) y tabla ausente (404).
 * - 53/57/58 (recursos/sistema): 503, problema del servidor, no del cliente.
 * - Resto o sin código: 500 genérico sin detalles (nunca filtrar internals).
 */
/** Símbolo exportado `fromDbError`. */
export const fromDbError = (e: unknown): HTTPException => {
	// Sin SQLSTATE no se sabe qué pasó: 500 genérico, como manda la regla.
	const code = sqlStateOf(e);
	// La causa se registra siempre: traducir a 400 sin decir qué columna falló
	// dejó un 23502 sin diagnóstico durante el despliegue.
	log.warn('db error', { code: code || 'sin código', causa: String((e as Error)?.message ?? e) });
	if (code === '') return new HTTPException(500, { message: 'Error interno del servidor' });
	// La clase son las 2 primeras letras: toda la 22 se comporta igual, etc.
	const cls = code.slice(0, 2);
	// Único duplicado: el mensaje nombra la restricción conocida (username o
	// email) para que el cliente entienda qué corregir; lo demás es genérico
	// para no revelar qué existe en la base.
	if (code === PG_CODES.UNIQUE_VIOLATION) {
		const cur = e as { constraint_name?: unknown };
		const c = typeof cur?.constraint_name === 'string' ? cur.constraint_name : '';
		if (c.includes('username')) return new HTTPException(409, { message: 'El username ya existe' });
		if (c.includes('email')) return new HTTPException(409, { message: 'El email ya existe' });
		return new HTTPException(409, { message: 'El recurso ya existe' });
	}
	switch (cls) {
		// Conexión caída o rechazada: el cliente no hizo nada mal.
		case '08':
			return new HTTPException(503, { message: 'Base de datos no disponible' });
		// Dato malformado (tipo, rango, formato): culpa del pedido.
		case '22':
			return new HTTPException(400, { message: 'Datos inválidos: dato inválido' });
		// Restricciones: FK/nulo/check son 400 (el pedido viola el modelo);
		// el resto (exclusión y demás) es 409 (choca con lo que ya hay).
		case '23':
			if (
				code === PG_CODES.FOREIGN_KEY_VIOLATION ||
				code === PG_CODES.NOT_NULL_VIOLATION ||
				code === PG_CODES.CHECK_VIOLATION
			)
				return new HTTPException(400, { message: `Datos inválidos: dato inválido (${code})` });
			return new HTTPException(409, { message: 'El recurso ya existe' });
		// Transacción en mal estado o abortada: reintentable (409).
		// Deadlock: 503, porque reintentar ya suele alcanzar.
		case '25':
		case '40':
			if (code === PG_CODES.DEADLOCK_DETECTED)
				return new HTTPException(503, { message: 'Servicio no disponible, reintentá' });
			return new HTTPException(409, { message: 'Conflicto de transacción, reintentá' });
		// Bloqueo sin espera disponible: otro la tiene; reintentable (409).
		case '55':
			return new HTTPException(409, { message: 'Conflicto de transacción, reintentá' });
		// Autorización de la base: se trata como credenciales inválidas.
		case '28':
			return new HTTPException(401, { message: 'Credenciales inválidas' });
		// Sintaxis o reglas de acceso: 400, salvo sin privilegio (403)
		// y tabla inexistente (404, que equivale a "no hay nada acá").
		case '42':
			if (code === PG_CODES.INSUFFICIENT_PRIVILEGE) return new HTTPException(403, { message: 'Prohibido' });
			if (code === PG_CODES.UNDEFINED_TABLE) return new HTTPException(404, { message: 'No encontrado' });
			return new HTTPException(400, { message: 'Datos inválidos: dato inválido' });
		// Sin recursos o intervención del operador: 503, nada que el cliente corrija.
		case '53':
		case '57':
		case '58':
			return new HTTPException(503, { message: 'Servicio no disponible' });
		// Clase desconocida: ante la duda, 500 genérico sin detalles.
		default:
			return new HTTPException(500, { message: 'Error interno del servidor' });
	}
};

// ── valibotcodes.ts:  Tabla de los tipos de issue de Valibot con su mensaje en español. ──
/**
 * Tipos de issue de Valibot 1.5 que los esquemas del proyecto producen,
 * cada uno con su plantilla en español (`{e}` = lo esperado).
 * Los esquemas (`string`, `object`) fallan por tipo recibido;
 * las acciones (`min_length`, `regex`) fallan por requisito incumplido.
 */
/** Símbolo exportado `VALIBOT_CODES`. */
export const VALIBOT_CODES = {
	// Esquemas: el valor no es del tipo pedido.
	string: 'texto',
	number: 'número',
	boolean: 'booleano',
	bigint: 'entero grande',
	date: 'fecha',
	object: 'objeto',
	array: 'lista',
	record: 'registro',
	literal: 'valor {e}',
	picklist: 'uno de {e}',
	never: 'nunca válido',
	// Formatos de texto: el valor no tiene la forma pedida.
	uuid: 'uuid válido',
	email: 'email válido',
	url: 'URL válida',
	ipv4: 'IP válida',
	ipv6: 'IP válida',
	// Tamaños: el valor no mide lo pedido.
	min_length: 'de {e} caracteres o más',
	max_length: 'de {e} caracteres o menos',
	length: 'de {e} caracteres exactos',
	min_value: 'mayor o igual a {e}',
	max_value: 'menor o igual a {e}',
	// Contenido: el valor no cumple la regla.
	integer: 'número entero',
	regex: 'formato válido',
	check: 'valor válido',
	includes: 'valor válido'
} as const;

/** Un tipo de issue conocido de la tabla. */
export type ValibotCode = keyof typeof VALIBOT_CODES;

// ── valiboterrors.ts:  Traductor único de issues de Valibot a español rioplatense. ──
/** Forma mínima de un issue de Valibot que el traductor necesita leer. */
export type IssueEntrada = {
	type?: string;
	message?: string;
	expected?: unknown;
	path?: Array<{ key?: unknown }>;
};

/**
 * Dice si el mensaje es el default inglés de Valibot (`Invalid ...`).
 * Los esquemas del proyecto declaran sus mensajes en español; esos se
 * conservan tal cual y solo se traduce lo que Valibot generó solo.
 */
const isDefaultEnglish = (message: string): boolean => message.startsWith('Invalid ');

/**
 * Rellena la plantilla `{e}` con lo esperado (`expected` del issue).
 * Sin esperado, la plantilla queda sin el paréntesis del detalle.
 */
const fillTemplate = (code: ValibotCode, expected: unknown): string => {
	const base = VALIBOT_CODES[code];
	const e = expected === null || expected === undefined ? '' : String(expected);
	if (!e) return base.replace(' {e}', '').replace('{e}', '').trim();
	return base.replace('{e}', e);
};

/**
 * Traduce un issue a su motivo en español.
 * Mensaje propio en español: se respeta. Default inglés: se traduce por tipo.
 * Tipo desconocido: se usa el mensaje original como última red.
 */
/** Símbolo exportado `reasonOf`. */
export const reasonOf = (issue: IssueEntrada): string => {
	const message = issue.message ?? 'valor inválido';
	if (!isDefaultEnglish(message)) return message;
	const type = issue.type ?? '';
	if (type in VALIBOT_CODES) return fillTemplate(type as ValibotCode, issue.expected);
	return message;
};

/**
 * Ruta del issue (`a.0.b`) o la etiqueta cuando el esquema no dice dónde.
 * Es el `field` del envelope para que el cliente ponga el foco en el campo.
 */
export const fieldOfIssue = (issue: IssueEntrada, label: string): string => {
	const ruta = (issue.path ?? [])
		.map((p) => String(p.key ?? ''))
		.filter(Boolean)
		.join('.');
	return ruta || label;
};

/**
 * Junta todos los issues en un solo error (reglas-manejo-de-errores §13:
 * todos a la vez, no uno por vez). Devuelve mensaje y primer campo.
 */
export const issuesToError = (
	issues: IssueEntrada[],
	label: string
): { message: string; field: string } => {
	const detalle = issues
		.map((i) => {
			const ruta = (i.path ?? []).map((p) => String(p.key ?? '')).filter(Boolean).join('.') || label;
			return `${ruta}: ${reasonOf(i)}`;
		})
		.join('; ');
	const field = issues.map((i) => fieldOfIssue(i, label)).find(Boolean) || label;
	return { message: `Datos inválidos: ${detalle}`, field };
};

// ── throws.ts:  Normalizador único de throws de los endpoints (catch automático). ──
/**
 * Normalizes any throw from an anonymous endpoint function.
 * - HTTPException and FieldError pass through untouched: they already carry
 *   the exact status, code and field the client must see.
 * - Database errors map by SQLSTATE class (unique→409, bad data→400,
 *   connection down→503); internals never leak to the client.
 * - Anything else becomes a generic 500 with no details.
 * The global onError then renders the envelope; this catch guarantees the
 * normalization even when the sub-app runs outside createApp (tests).
 */
/**
 * Exige un valor (el 404 honesto sin oráculo, la forma más repetida del backend).
 * @param value Fila, flag u objeto; @param message Mensaje (default 'No encontrado'); @returns El valor.
 */
/** Símbolo exportado `or404`. */
export const or404 = <T>(value: T | null | undefined, message = 'No encontrado'): T => {
	if (!value) throw new HTTPException(404, { message });
	return value;
}

/** Símbolo exportado `normalizeThrow`. */
export const normalizeThrow = (e: unknown): never => {
	if (e instanceof HTTPException || isFieldError(e)) throw e;
	throw fromDbError(e);
};

// ── on-error.ts:  El borde único de errores de la app (onError + notFound de Hono). ──
/**
 * Maps every HTTP status to the envelope code (same codes AppError used).
 * Unknown 4xx default to VALIDATION; unknown 5xx to INTERNAL.
 */
export const codeOf = (status: number): string => {
	switch (status) {
		case 400:
			return 'VALIDATION';
		case 401:
			return 'UNAUTHORIZED';
		case 403:
			return 'FORBIDDEN';
		case 404:
			return 'NOT_FOUND';
		case 409:
			return 'CONFLICT';
		case 413:
			return 'PAYLOAD_TOO_LARGE';
		case 429:
			return 'TOO_MANY_REQUESTS';
		case 503:
			return 'UNAVAILABLE';
		default:
			return status >= 500 ? 'INTERNAL' : 'VALIDATION';
	}
};

/**
 * Answers 404 when no route matched. Same envelope, no oracle: missing
 * routes look exactly like missing resources.
 */
export const handleNotFound = (c: Context): Response => {
	const rid = c.get('requestId') as string | undefined;
	return c.json({ error: { code: 'NOT_FOUND', message: 'No encontrado', request_id: rid } }, 404);
};

/**
 * Answers a thrown HTTPException as envelope.
 * - Empty message (bare `throw new HTTPException(404)`): voiced with the
 *   contract `outcomes` of this route when declared; generic fallback else.
 * - Own message always wins: specific errors keep their exact words.
 * - Broken native JSON speaks English: normalized to rioplatense.
 * - `cause.retryAfterSecs` travels as Retry-After header (rate limits).
 * - Contract-owned cause fields (e.g. `{code:'suspendida', hasta, motivo}`
 *   from suspended login) travel in the envelope over the generic code.
 */
const answerHttp = (e: HTTPException, c: Context, rid: string | undefined): Response => {
	const codigo = codeOf(e.status);
	// The caller logs with the real request id; the level comes from the status.
	if (e.status >= 500) log.error('app error 5xx', { code: codigo, causa: e.message });
	else if (e.status === 429) log.warn('app error 429', { code: codigo });
	else log.info('app error 4xx', { code: codigo });
	// Contract voice: bare throws answer with the declared human message.
	const outcomes = (c.get as (k: string) => unknown)('outcomes') as Record<number, string> | undefined;
	const voiced = e.message === '' ? outcomes?.[e.status] : undefined;
	const opaco = (c.get as (k: string) => unknown)('opaque') === true;
	// Native validator message for broken JSON: normalize to rioplatense.
	// Opaco (login): el 400 es siempre el canónico — ni el mensaje nombra campos.
	const message =
		opaco && e.status === 400
			? 'Datos inválidos'
			: (voiced ??
					(e.status === 400 && e.message === 'Malformed JSON in request body'
						? 'Datos inválidos: json inválido'
						: e.message));
	// Rate-limit wait time travels as a header, not in the body.
	const espera = (e.cause as { retryAfterSecs?: unknown } | undefined)?.retryAfterSecs;
	if (typeof espera === 'number') c.header('Retry-After', String(espera));
	// Extra cause fields belong to the contract: they ride the envelope.
	// Opaco (login): el `field` nunca sale — decir qué credencial falló es un oráculo.
	const extra = e.cause && typeof e.cause === 'object' && !Array.isArray(e.cause) ? (e.cause as Record<string, unknown>) : {};
	const { retryAfterSecs: _ignored, field: _f, ...resto } = extra;
	if (!opaco && _f !== undefined) (resto as Record<string, unknown>)['field'] = _f;
	return c.json({ error: { code: codigo, message: message, request_id: rid, ...resto } }, e.status as 400);
};

/**
 * The single error edge: every HTTPException goes to the envelope, the rest
 * is a generic 500. Register with `app.onError(handleError)`.
 */
export const handleError = (e: Error, c: Context): Response => {
	const rid = c.get('requestId') as string | undefined;
	// FieldError without controller wrapping: 400 with field (FUND-03).
	// Opaco (login): sin field — el mensaje genérico ya dice que hay error.
	if (isFieldError(e)) {
		const opaco = (c.get as (k: string) => unknown)('opaque') === true;
		return c.json(
			{
				error: {
					code: 'VALIDATION',
					...(opaco ? {} : { field: e.field }),
					message: opaco ? 'Datos inválidos' : e.message,
					request_id: rid
				}
			},
			400
		);
	}
	// Expected errors: envelope with their status, logged once by level.
	if (e instanceof HTTPException) return answerHttp(e, c, rid);
	// Unexpected: log with cause, then check the raw Drizzle error underneath;
	// a mapped 4xx answers that, otherwise generic 500 with no details.
	log.error('app error 5xx', { code: 'INTERNAL', causa: String((e as Error)?.message ?? e) });
	const mapped = fromDbError(e);
	if (mapped.status >= 400 && mapped.status < 500) throw mapped;
	return c.json({ error: { code: 'INTERNAL', message: 'Error interno del servidor', request_id: rid } }, 500);
};
