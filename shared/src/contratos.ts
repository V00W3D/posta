// TYPE: Contract
// ROLE: Forma única de los contratos de endpoint compartidos con el backend.
// RESPONSIBILITY: Declarar qué lleva un contrato (ruta, acceso, I/O, códigos,
// mensajes y ejemplos) para que `endpoint()` lo ejecute sin boilerplate.
// DEFINED: Acceso, Entradas, Contrato.

import type * as v from 'valibot';

/** Quién puede llamar: public (sin middleware), session (con sesión), private (admin con sesión). */
export type Acceso = 'public' | 'session' | 'private';

/** Entradas validadas del contrato; cada parte es un esquema Valibot. */
export type Entradas<
	P extends v.GenericSchema | never = never,
	Q extends v.GenericSchema | never = never,
	B extends v.GenericSchema | never = never
> = {
	params?: P;
	query?: Q;
	body?: B;
};

/** Contrato de un endpoint: ruta + acceso + I/O + códigos + mensajes + ejemplos.
 *  La I y la O usan los esquemas Valibot de shared; `codes`/`messages`
 *  documentan el contrato de error (reglas-manejo-de-errores §22). */
export type Contrato<
	P extends v.GenericSchema | never = never,
	Q extends v.GenericSchema | never = never,
	B extends v.GenericSchema | never = never
> = {
	path: string;
	method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE' | 'HEAD';
	access: Acceso;
	/** Política de límite (FUND-11); sin valor no limita. */
	rate?: string;
	/** Cache-Control literal para respuestas públicas (ej. catálogos). */
	cache?: string;
	I: Entradas<P, Q, B>;
	/** Esquema de la respuesta 2xx (para documentar y validar a futuro). */
	O?: v.GenericSchema;
	codes: number[];
	messages: string[];
	examples?: Array<{ titulo: string; pide?: unknown; responde: unknown; codigo: number }>;
};
