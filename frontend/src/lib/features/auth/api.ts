// TYPE: Functional
// ROLE: API de la feature auth — objetos delgados sobre core/http.
// RESPONSIBILITY: Solo mapear endpoint → función tipada. Base URL, auth,
//                  errores y unwrap de `{data}` viven en lib/core/http.ts.
// MAIN OPERATION: authApi (register, login), verifyApi y recoveryApi.

import { http } from '$lib/core/http';

/** Datos para crear una cuenta (nombres tal cual los pide el backend). */
export interface RegisterInput {
	username: string;
	email: string;
	password: string;
	first_name: string;
	middle_names: string[];
	last_names: string[];
	phone?: string;
	sex?: string;
	tipo_cuenta?: 'persona' | 'empresa';
}

/** Respuesta de POST /register: solo el id, sin token (decisión del dueño). */
export interface RegisterResult {
	user_id: string;
}

/** Respuesta de POST /login: token de sesión + id + username. */
export interface LoginResult {
	token: string;
	user_id: string;
	username: string;
}

/** Registro, login y logout contra la API real. */
export const authApi = {
	/** Crea la cuenta; el backend responde 201 con `{user_id}` (no loguea). */
	register: (input: RegisterInput): Promise<RegisterResult> =>
		http.post<RegisterResult>('/register', input),

	/** Inicia sesión con username o email; el backend responde 201 con token. */
	login: (identity: string, password: string): Promise<LoginResult> =>
		http.post<LoginResult>('/login', { identity, password }),

	/** Cierra la sesión: revoca y limpia la cookie en el backend. */
	logout: (): Promise<{ ok: boolean }> => http.post<{ ok: boolean }>('/logout', {})
};

/** Salida del pedido de código: segundos hasta que vence (15 min = 900). */
export interface VerifyRequestResult {
	expires_in_secs: number;
}

/** Salida de la confirmación: siempre true si no falló. */
export interface VerifyConfirmResult {
	verified: boolean;
}

/** Verificación de email/teléfono: pide código de 6 dígitos y lo confirma.
 *  Request lleva `{value}`, confirm solo `{code}` (el destino sale de la sesión). */
export const verifyApi = {
	/** Pide código para el email (201, `{expires_in_secs}`). */
	pedirEmail: (value: string): Promise<VerifyRequestResult> =>
		http.post<VerifyRequestResult>('/verify/email/request', { value }),

	/** Confirma el código del email (200, `{verified}`). */
	confirmarEmail: (code: string): Promise<VerifyConfirmResult> =>
		http.post<VerifyConfirmResult>('/verify/email/confirm', { code }),

	/** Pide código para el teléfono (201, `{expires_in_secs}`). */
	pedirTelefono: (value: string): Promise<VerifyRequestResult> =>
		http.post<VerifyRequestResult>('/verify/phone/request', { value }),

	/** Confirma el código del teléfono (200, `{verified}`). */
	confirmarTelefono: (code: string): Promise<VerifyConfirmResult> =>
		http.post<VerifyConfirmResult>('/verify/phone/confirm', { code })
};

/** Salida del pedido de recovery: segundos hasta que vence (60 min = 3600). */
export interface RecoveryRequestResult {
	expires_in_secs: number;
}

/** Salida del reseteo: siempre true si no falló. */
export interface RecoveryResetResult {
	reset: boolean;
}

/** Recupero de clave: pedido siempre 200 (sin oráculo) y reseteo con token.
 *  El token llega al email registrado (canal de mentira al log del backend). */
export const recoveryApi = {
	/** Pide token de recovery para el email (200, `{expires_in_secs}`). */
	pedir: (email: string): Promise<RecoveryRequestResult> =>
		http.post<RecoveryRequestResult>('/recovery/request', { email }),

	/** Resetea la clave con el token (200, `{reset}`); clave fuerte como en registro. */
	resetear: (token: string, new_password: string): Promise<RecoveryResetResult> =>
		http.post<RecoveryResetResult>('/recovery/reset', { token, new_password })
};
