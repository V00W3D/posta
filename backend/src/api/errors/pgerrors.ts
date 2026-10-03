// TYPE: Functional
// ROLE: Traductor único de errores de base de datos a HTTP.
// RESPONSIBILITY: Mapear cualquier error de Postgres/Drizzle (desenvolviendo
// `cause` hasta 3 niveles) a un HTTPException con estado y mensaje correctos,
// sin filtrar detalles internos. Clases y códigos de pgcodes.ts.
// MAIN OPERATION: fromDbError(e) devuelve el HTTPException que corresponde.

import { HTTPException } from 'hono/http-exception';
import { PG_CODES } from './pgcodes.ts';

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
