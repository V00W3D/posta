/**
 * @module validation
 * @description Reglas de validación del form. Los números salen de
 *              `POSTA_LIMITS` y los esquemas de cuenta/perfil de
 *              `posta-shared` (misma regla y mensaje que la API).
 *              Cada función retorna `null` si es válido, o string de error.
 *              Incluye `passwordChecks`, la única fuente de la fortaleza
 *              0–5 de la contraseña.
 */

import { POSTA_LIMITS } from '$lib/domain/posta';
import {
	chequearBio,
	chequearFoto,
	ClaveSchema,
	CUENTA_LIMITS,
	EmailSchema,
	esErrorCampo,
	mensajeDe,
	TelefonoValorSchema,
	UsernameSchema
} from 'posta-shared';

/**
 * Valida que un título de posta tenga la longitud requerida.
 *
 * @param titulo - Título a validar.
 * @returns `null` si es válido, string de error si no lo es.
 *
 * @example
 * ```ts
 * validateTitulo(''); // "El título es obligatorio"
 * validateTitulo('Bici'); // null
 * ```
 */
export const validateTitulo = (titulo: string): string | null => {
	const trimmed = titulo.trim();
	const { min, max } = POSTA_LIMITS.titulo;
	if (trimmed.length === 0) return 'El título es obligatorio';
	if (trimmed.length < min) return `El título debe tener al menos ${min} caracteres`;
	if (trimmed.length > max) return `El título no puede superar ${max} caracteres`;
	return null;
}

/**
 * Valida que el cuerpo de un posta no exceda la longitud máxima.
 *
 * @param cuerpo - Cuerpo a validar (opcional).
 * @returns `null` si es válido, string de error si no lo es.
 */
export const validateCuerpo = (cuerpo: string | undefined): string | null => {
	if (!cuerpo) return null;
	const v = cuerpo.trim();
	if (!v) return null;
	if (v.length > POSTA_LIMITS.cuerpo.max)
		return `El cuerpo no puede superar ${POSTA_LIMITS.cuerpo.max} caracteres`;
	return null;
}

/**
 * Valida que una coordenada geográfica esté en rango válido.
 *
 * @param lat - Latitud (-90 a 90).
 * @param lng - Longitud (-180 a 180).
 * @returns `null` si es válido, string de error si no lo es.
 */
export const validateCoords = (lat: number | null, lng: number | null): string | null => {
	if (lat === null && lng === null) return null;
	if (lat === null || lng === null) return 'Latitud y longitud deben ir juntas';
	const { min: latMin, max: latMax } = POSTA_LIMITS.lat;
	const { min: lngMin, max: lngMax } = POSTA_LIMITS.lng;
	if (lat < latMin || lat > latMax) return `Latitud fuera de rango (${latMin} a ${latMax})`;
	if (lng < lngMin || lng > lngMax) return `Longitud fuera de rango (${lngMin} a ${lngMax})`;
	return null;
}

/**
 * Valida el nombre de usuario con el esquema compartido (3 a 30, mismo
 * mensaje que la API): `null` si es válido, string de error si no.
 *
 * @param username - Nombre de usuario ya recortado o sin recortar.
 * @returns `null` si es válido, string de error si no lo es.
 */
export const validateUsername = (username: string): string | null => {
	return mensajeDe(UsernameSchema, username);
}

/**
 * Valida el email con el esquema compartido (mismo mensaje que la API).
 *
 * @param email - Email ya recortado o sin recortar.
 * @returns `null` si es válido, string de error si no lo es.
 */
export const validateEmail = (email: string): string | null => {
	return mensajeDe(EmailSchema, email);
}

/**
 * Valida la contraseña fuerte con el esquema compartido (8+ con mayúscula,
 * minúscula, dígito y especial; mismo mensaje que la API).
 *
 * @param password - Contraseña sin recortar (los espacios valen).
 * @returns `null` si es válida, string de error si no lo es.
 */
export const validatePassword = (password: string): string | null => {
	return mensajeDe(ClaveSchema, password);
}

/**
 * Valida el teléfono opcional con el esquema compartido: vacío vale; si hay
 * algo, 7 a 20 caracteres del alfabeto permitido (mismo mensaje que la API).
 *
 * @param phone - Teléfono ya recortado o sin recortar.
 * @returns `null` si es válido, string de error si no lo es.
 */
export const validatePhone = (phone: string): string | null => {
	const v = phone.trim();
	if (!v) return null;
	return mensajeDe(TelefonoValorSchema, phone);
}

/**
 * Valida la foto opcional con el esquema compartido (vacía vale; si hay algo
 * tiene que ser URL http/https absoluta, mismo mensaje que la API).
 * El render tolerante a relativas sigue en `urlSegura` (format): eso es
 * mostrar, no validar.
 *
 * @param foto - URL ya recortada o sin recortar.
 * @returns `null` si es válida, string de error si no lo es.
 */
export const validateFoto = (foto: string | undefined): string | null => {
	if (!foto) return null;
	if (!foto.trim()) return null;
	try {
		chequearFoto(foto);
		return null;
	} catch (e) {
		if (esErrorCampo(e)) return e.message;
		throw e;
	}
}

/**
 * Valida la bio del perfil con el esquema compartido: vacía vale (borra);
 * si hay algo, como mucho 280 caracteres (mismo mensaje que la API).
 *
 * @param bio - Bio ya recortada o sin recortar.
 * @returns `null` si es válida, string de error si no lo es.
 */
export const validateBio = (bio: string | undefined | null): string | null => {
	try {
		chequearBio(bio);
		return null;
	} catch (e) {
		if (esErrorCampo(e)) return e.message;
		throw e;
	}
}

/** Resultado puro de `passwordChecks`: cada regla, puntaje y veredicto. */
export type FortalezaPassword = {
	len: boolean;
	may: boolean;
	min: boolean;
	dig: boolean;
	esp: boolean;
	score: number;
	etiqueta: string;
	color: string;
};

/**
 * Calcula la fortaleza 0–5 de una contraseña: cada regla cumplida
 * suma un punto; sin 8 caracteres no hay veredicto (etiqueta vacía).
 *
 * @param password - Contraseña a medir.
 * @returns Reglas individuales, puntaje, etiqueta y color de barra.
 */
export const passwordChecks = (password: string): FortalezaPassword => {
	const len = password.length >= CUENTA_LIMITS.clave.min;
	const may = /[A-Z]/.test(password);
	const min = /[a-z]/.test(password);
	const dig = /\d/.test(password);
	const esp = /[^A-Za-z0-9]/.test(password);
	const score = (len ? 1 : 0) + (may ? 1 : 0) + (min ? 1 : 0) + (dig ? 1 : 0) + (esp ? 1 : 0);
	const etiqueta = !len
		? ''
		: score <= 1
			? 'Muy débil'
			: score === 2
				? 'Débil'
				: score === 3
					? 'Decente'
					: score === 4
						? 'Fuerte'
						: 'Muy fuerte';
	const color =
		score <= 1
			? 'bg-danger'
			: score === 2
				? 'bg-warning'
				: score === 3
					? 'bg-caution'
					: score === 4
						? 'bg-success'
						: 'bg-success-deep';
	return { len, may, min, dig, esp, score, etiqueta, color };
}
