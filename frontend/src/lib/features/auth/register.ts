// TYPE: Functional
// ROLE: Lógica pura del formulario /register (payload y errores).
// RESPONSIBILITY: Armar el payload de registro y mapear errores HTTP a campos.
// MAIN OPERATION: armarRegistro + describirErrorRegistro (sin DOM ni fetch).

import { comaALista } from '$lib/utils/forms';
import type { RegisterInput } from '$lib/features/auth/api';
import { ApiError } from '$lib/core/http';

/** Valores crudos del formulario tal cual los escribe el visitante. */
export interface RegistroCrudo {
	username: string;
	email: string;
	password: string;
	firstName: string;
	middleNames: string;
	lastNames: string;
	phone: string;
	sex: string;
	tipoCuenta: 'persona' | 'empresa';
	/** LEG-01: casilla de términos (obligatoria) y declaración de 13+ (obligatoria). */
	aceptaTerminos: boolean;
	mayor13: boolean;
}

// Propósito: convierte el texto del formulario al payload de POST /register.
// Decide el recorte, qué opcionales viajan y los apellidos como arreglo sin vacíos.
export function armarRegistro(v: RegistroCrudo): RegisterInput {
	const phone = v.phone.trim();
	return {
		username: v.username.trim(),
		email: v.email.trim(),
		password: v.password,
		first_name: v.firstName.trim(),
		middle_names: comaALista(v.middleNames),
		last_names: comaALista(v.lastNames),
		...(phone ? { phone } : {}),
		sex: v.sex,
		tipo_cuenta: v.tipoCuenta,
		acepta_terminos: v.aceptaTerminos,
		mayor_13: v.mayor13
	};
}

/** Error ya clasificado para la pantalla: campo afectado y mensaje a mostrar. */
export interface ErrorRegistro {
	campo: 'username' | 'email' | 'password' | 'phone' | null;
	mensaje: string;
}

/** Normaliza el campo que manda la API al nombre del input (`user`→`username`). */
function normalizarCampo(field: string | undefined): ErrorRegistro['campo'] {
	if (field === 'username' || field === 'user') return 'username';
	if (field === 'email') return 'email';
	if (field === 'password') return 'password';
	if (field === 'phone') return 'phone';
	return null;
}

// Propósito: traduce el fallo de POST /register a mensaje junto al campo.
// Decide 409→campo que choca (conserva formulario), 429→reintento, resto→banner.
export function describirErrorRegistro(e: unknown): ErrorRegistro {
	if (e instanceof ApiError && e.status === 429)
		return { campo: null, mensaje: 'Demasiados intentos: esperá e intentá de nuevo.' };
	if (e instanceof ApiError && e.status === 409) {
		const campo = normalizarCampo(e.field);
		if (campo === 'username')
			return { campo, mensaje: 'Ese usuario ya está en uso. Probá con otro.' };
		if (campo === 'email')
			return { campo, mensaje: 'Ese email ya tiene cuenta. Probá con otro o iniciá sesión.' };
		const mensaje = e instanceof Error ? e.message : 'No se pudo crear tu cuenta.';
		return { campo, mensaje };
	}
	if (e instanceof ApiError && e.status === 400 && e.field) {
		const campo = normalizarCampo(e.field);
		return { campo, mensaje: e.message };
	}
	const mensaje = e instanceof Error ? e.message : 'No se pudo crear tu cuenta.';
	return { campo: null, mensaje };
}
