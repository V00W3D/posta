// TYPE: Functional
// ROLE: Traductor único de errores de base de datos a HTTP.
// RESPONSIBILITY: Mapear cualquier error de Postgres/Drizzle (desenvolviendo
// `cause` hasta 3 niveles) a un HTTPException con estado y mensaje correctos,
// sin filtrar detalles internos. Clases y códigos de _pg-codes.ts.
// MAIN OPERATION: fromDbError(e) devuelve el HTTPException que corresponde.

import { HTTPException } from 'hono/http-exception';
import { PG_CODES } from './_pg-codes.ts';

/**
 * Extrae el SQLSTATE del error aunque venga envuelto por Drizzle.
 * Drizzle mete el error crudo de postgres-js en `cause`, a veces anidado.
 */
const sqlStateOf = (e: unknown): string => {
	let cur: unknown = e;
	for (let i = 0; i < 3 && cur; i++) {
		const code = (cur as { code?: unknown })?.code;
		if (typeof code === 'string' && code !== '') return code;
		cur = (cur as { cause?: unknown })?.cause;
	}
	return '';
};

/**
 * Traduce un error de base a HTTP por clase SQLSTATE:
 * 08 conexión→503, 22 dato→400, 23 restricción→409/400, 25/40/55→409,
 * 28→401, 42→400/403/404, 53/57/58→503, resto→500 genérico sin detalles.
 */
export const fromDbError = (e: unknown): HTTPException => {
	const code = sqlStateOf(e);
	if (code === '') return new HTTPException(500, { message: 'Error interno del servidor' });
	const cls = code.slice(0, 2);
	// 23505 único: mensaje según restricción conocida, sin exponer la fila.
	if (code === PG_CODES.UNIQUE_VIOLATION) {
		const cur = e as { constraint_name?: unknown };
		const c = typeof cur?.constraint_name === 'string' ? cur.constraint_name : '';
		if (c.includes('username')) return new HTTPException(409, { message: 'El username ya existe' });
		if (c.includes('email')) return new HTTPException(409, { message: 'El email ya existe' });
		return new HTTPException(409, { message: 'El recurso ya existe' });
	}
	switch (cls) {
		case '08':
			return new HTTPException(503, { message: 'Base de datos no disponible' });
		case '22':
			return new HTTPException(400, { message: 'Datos inválidos: dato inválido' });
		case '23':
			if (
				code === PG_CODES.FOREIGN_KEY_VIOLATION ||
				code === PG_CODES.NOT_NULL_VIOLATION ||
				code === PG_CODES.CHECK_VIOLATION
			)
				return new HTTPException(400, { message: `Datos inválidos: dato inválido (${code})` });
			return new HTTPException(409, { message: 'El recurso ya existe' });
		case '25':
		case '40':
			if (code === PG_CODES.DEADLOCK_DETECTED)
				return new HTTPException(503, { message: 'Servicio no disponible, reintentá' });
			return new HTTPException(409, { message: 'Conflicto de transacción, reintentá' });
		case '55':
			return new HTTPException(409, { message: 'Conflicto de transacción, reintentá' });
		case '28':
			return new HTTPException(401, { message: 'Credenciales inválidas' });
		case '42':
			if (code === PG_CODES.INSUFFICIENT_PRIVILEGE) return new HTTPException(403, { message: 'Prohibido' });
			if (code === PG_CODES.UNDEFINED_TABLE) return new HTTPException(404, { message: 'No encontrado' });
			return new HTTPException(400, { message: 'Datos inválidos: dato inválido' });
		case '53':
		case '57':
		case '58':
			return new HTTPException(503, { message: 'Servicio no disponible' });
		default:
			return new HTTPException(500, { message: 'Error interno del servidor' });
	}
};
