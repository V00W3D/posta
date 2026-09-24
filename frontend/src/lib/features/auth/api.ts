// TYPE: Functional
// ROLE: API de la feature auth — objetos delgados sobre core/http.
// RESPONSIBILITY: Solo mapear endpoint → función tipada. Base URL, auth,
//                  errores y unwrap de `{data}` viven en lib/core/http.ts.
// MAIN OPERATION: authApi (register, login).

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
}

/** Respuesta de POST /register: solo el id, sin token (decisión del dueño). */
export interface RegisterResult {
	user_id: string;
}

/** Respuesta de POST /login: token de sesión + id. */
export interface LoginResult {
	token: string;
	user_id: string;
}

/** Registro y login contra la API real. */
export const authApi = {
	/** Crea la cuenta; el backend responde 201 con `{user_id}` (no loguea). */
	register: (input: RegisterInput): Promise<RegisterResult> =>
		http.post<RegisterResult>('/register', input),

	/** Inicia sesión con username o email; el backend responde 201 con token. */
	login: (identity: string, password: string): Promise<LoginResult> =>
		http.post<LoginResult>('/login', { identity, password })
};
