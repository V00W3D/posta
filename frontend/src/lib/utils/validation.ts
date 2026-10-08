/**
 * @module validation
 * @description Reglas de validación del form. Los esquemas de cuenta/perfil de
 *              `$lib/contracts` (misma regla y mensaje que la API).
 *              Cada función retorna `null` si es válido, o string de error.
 *              Incluye `passwordChecks`, la única fuente de la fortaleza
 *              0–5 de la contraseña.
 */

import type { DocBlock } from '$lib/contracts/doc';
import { audioUrls, extractText, imageUrls } from '$lib/contracts/doc';
import { ACCOUNT_LIMITS } from '$lib/contracts/limits';
import { isFieldError } from '$lib/contracts/errors';
import {
	checkBio,
	checkPhoto,
	PasswordSchema,
	EmailSchema,
	messageOf,
	PhoneValueSchema,
	UsernameSchema
} from '$lib/contracts/schemas';

/**
 * Valida que el documento tenga algo: texto, imagen o audio.
 *
 * @param doc - Bloques del documento.
 * @returns `null` si hay contenido, string de error si está vacío.
 */
/** Símbolo exportado `validateDoc`. */
export const validateDoc = (doc: DocBlock[]): string | null => {
	if (extractText(doc).trim() || imageUrls(doc).length > 0 || audioUrls(doc).length > 0) return null;
	return 'Contá algo, poné un título o agregá una foto';
}

/**
 * Valida el nombre de usuario con el esquema compartido (3 a 30, mismo
 * mensaje que la API): `null` si es válido, string de error si no.
 *
 * @param username - Nombre de usuario ya recortado o sin recortar.
 * @returns `null` si es válido, string de error si no lo es.
 */
/** Símbolo exportado `validateUsername`. */
export const validateUsername = (username: string): string | null => {
	return messageOf(UsernameSchema, username);
}

/**
 * Valida el email con el esquema compartido (mismo mensaje que la API).
 *
 * @param email - Email ya recortado o sin recortar.
 * @returns `null` si es válido, string de error si no lo es.
 */
/** Símbolo exportado `validateEmail`. */
export const validateEmail = (email: string): string | null => {
	return messageOf(EmailSchema, email);
}

/**
 * Valida la contraseña fuerte con el esquema compartido (8+ con mayúscula,
 * minúscula, dígito y especial; mismo mensaje que la API).
 *
 * @param password - Contraseña sin recortar (los espacios valen).
 * @returns `null` si es válida, string de error si no lo es.
 */
/** Símbolo exportado `validatePassword`. */
export const validatePassword = (password: string): string | null => {
	return messageOf(PasswordSchema, password);
}

/**
 * Valida el teléfono opcional con el esquema compartido: vacío vale; si hay
 * algo, 7 a 20 caracteres del alfabeto permitido (mismo mensaje que la API).
 *
 * @param phone - Teléfono ya recortado o sin recortar.
 * @returns `null` si es válido, string de error si no lo es.
 */
/** Símbolo exportado `validatePhone`. */
export const validatePhone = (phone: string): string | null => {
	const v = phone.trim();
	if (!v) return null;
	return messageOf(PhoneValueSchema, phone);
}

/**
 * Valida la foto opcional con el esquema compartido (vacía vale; si hay algo
 * tiene que ser URL http/https absoluta, mismo mensaje que la API).
 * El render tolerante a relativas sigue en `safeUrl` (format): eso es
 * mostrar, no validar.
 *
 * @param foto - URL ya recortada o sin recortar.
 * @returns `null` si es válida, string de error si no lo es.
 */
/** Símbolo exportado `validatePhoto`. */
export const validatePhoto = (foto: string | undefined): string | null => {
	if (!foto) return null;
	if (!foto.trim()) return null;
	try {
		checkPhoto(foto);
		return null;
	} catch (e) {
		if (isFieldError(e)) return e.message;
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
/** Símbolo exportado `validateBio`. */
export const validateBio = (bio: string | undefined | null): string | null => {
	try {
		checkBio(bio);
		return null;
	} catch (e) {
		if (isFieldError(e)) return e.message;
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
/** Símbolo exportado `passwordChecks`. */
export const passwordChecks = (password: string): FortalezaPassword => {
	const len = password.length >= ACCOUNT_LIMITS.clave.min;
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
