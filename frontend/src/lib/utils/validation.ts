/**
 * @module validation
 * @description Reglas de validación del form. Los números salen de
 *              `POSTA_LIMITS` (dominio, única fuente del frontend).
 *              Cada función retorna `null` si es válido, o string de error.
 *              Incluye las reglas de cuenta (register) y `passwordChecks`,
 *              la única fuente de la fortaleza 0–5 de la contraseña.
 */

import { POSTA_LIMITS } from '$lib/domain/posta';
import { urlSegura } from '$lib/utils/format';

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
export function validateTitulo(titulo: string): string | null {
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
export function validateCuerpo(cuerpo: string | undefined): string | null {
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
export function validateCoords(lat: number | null, lng: number | null): string | null {
	if (lat === null && lng === null) return null;
	if (lat === null || lng === null) return 'Latitud y longitud deben ir juntas';
	const { min: latMin, max: latMax } = POSTA_LIMITS.lat;
	const { min: lngMin, max: lngMax } = POSTA_LIMITS.lng;
	if (lat < latMin || lat > latMax) return `Latitud fuera de rango (${latMin} a ${latMax})`;
	if (lng < lngMin || lng > lngMax) return `Longitud fuera de rango (${lngMin} a ${lngMax})`;
	return null;
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PHONE_RE = /^[+\d()\- ]+$/;

/**
 * Valida el nombre de usuario (register): 3 a 30 caracteres.
 *
 * @param username - Nombre de usuario ya recortado o sin recortar.
 * @returns `null` si es válido, string de error si no lo es.
 */
export function validateUsername(username: string): string | null {
	const v = username.trim();
	if (!v) return 'El usuario es obligatorio.';
	if (v.length < 3 || v.length > 30) return 'De 3 a 30 caracteres.';
	return null;
}

/**
 * Valida el email (register): obligatorio con formato básico.
 *
 * @param email - Email ya recortado o sin recortar.
 * @returns `null` si es válido, string de error si no lo es.
 */
export function validateEmail(email: string): string | null {
	const v = email.trim();
	if (!v) return 'El email es obligatorio.';
	if (!EMAIL_RE.test(v)) return 'Escribí un email válido.';
	return null;
}

/**
 * Valida la contraseña fuerte (register): 8+ con mayúscula,
 * minúscula, dígito y especial.
 *
 * @param password - Contraseña sin recortar (los espacios valen).
 * @returns `null` si es válida, string de error si no lo es.
 */
export function validatePassword(password: string): string | null {
	if (!password) return 'La contraseña es obligatoria.';
	const c = passwordChecks(password);
	if (c.len && c.may && c.min && c.dig && c.esp) return null;
	return 'Pedí 8 con mayúscula, minúscula, dígito y especial.';
}

/**
 * Valida el teléfono opcional (register): vacío vale; si hay algo,
 * 7 a 20 caracteres de dígitos, +, espacios, guiones o paréntesis.
 *
 * @param phone - Teléfono ya recortado o sin recortar.
 * @returns `null` si es válido, string de error si no lo es.
 */
export function validatePhone(phone: string): string | null {
	const v = phone.trim();
	if (!v) return null;
	if (v.length < 7 || v.length > 20)
		return 'De 7 a 20 caracteres con dígitos, +, espacios, guiones o paréntesis.';
	if (!PHONE_RE.test(v))
		return 'De 7 a 20 caracteres con dígitos, +, espacios, guiones o paréntesis.';
	const digitos = v.replace(/\D/g, '').length;
	if (digitos < 7) return 'De 7 a 20 caracteres con dígitos, +, espacios, guiones o paréntesis.';
	return null;
}

/**
 * Valida la foto opcional (misma regla que el backend validator::url):
 * vacía vale; si hay algo tiene que ser URL http/https absoluta.
 * Delega el filtrado de esquemas peligrosos en `urlSegura` (única
 * fuente) y exige además absoluta, como antes.
 *
 * @param foto - URL ya recortada o sin recortar.
 * @returns `null` si es válida, string de error si no lo es.
 */
export function validateFoto(foto: string | undefined): string | null {
	if (!foto) return null;
	const v = foto.trim();
	if (!v) return null;
	if (urlSegura(v) === null) return 'La foto tiene que ser una URL válida';
	try {
		const u = new URL(v);
		if (u.protocol !== 'http:' && u.protocol !== 'https:')
			return 'La foto tiene que ser una URL válida';
		return null;
	} catch {
		// Relativa (que urlSegura acepta para render) no vale como foto.
		return 'La foto tiene que ser una URL válida';
	}
}

/**
 * Valida la bio del perfil: vacía vale (borra); si hay algo,
 * como mucho 160 caracteres.
 *
 * @param bio - Bio ya recortada o sin recortar.
 * @returns `null` si es válida, string de error si no lo es.
 */
export function validateBio(bio: string | undefined | null): string | null {
	if (!bio) return null;
	const v = bio.trim();
	if (!v) return null;
	if (v.length > 160) return 'La bio no puede superar 160 caracteres';
	return null;
}

/** Resultado puro de `passwordChecks`: cada regla, puntaje y veredicto. */
export interface FortalezaPassword {
	len: boolean;
	may: boolean;
	min: boolean;
	dig: boolean;
	esp: boolean;
	score: number;
	etiqueta: string;
	color: string;
}

/**
 * Calcula la fortaleza 0–5 de una contraseña: cada regla cumplida
 * suma un punto; sin 8 caracteres no hay veredicto (etiqueta vacía).
 *
 * @param password - Contraseña a medir.
 * @returns Reglas individuales, puntaje, etiqueta y color de barra.
 */
export function passwordChecks(password: string): FortalezaPassword {
	const len = password.length >= 8;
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
