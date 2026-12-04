// TYPE: Functional
// ROLE: API de la feature auth — objetos delgados sobre core/http.
// RESPONSIBILITY: Solo mapear endpoint → función tipada. Base URL,
//                  errores y unwrap de `{data}` viven en lib/core/http.ts.
// MAIN OPERATION: authApi (register, login, me, logout), verifyApi y recoveryApi.

import { http } from '$lib/nucleo/http';
import { Rutas } from '$lib/nucleo/rutas';

/** Datos para crear una cuenta (nombres tal cual los pide el backend). */
export type RegisterInput = {
	username: string;
	email: string;
	password: string;
	first_name: string;
	middle_names: string[];
	last_names: string[];
	sex?: string;
	tipo_cuenta?: 'persona' | 'empresa';
	/** LEG-01: aceptación obligatoria de los términos vigentes. */
	acepta_terminos: boolean;
	/** LEG-01: declaración de 13 años o más (decisión documentada, no ley). */
	mayor_13: boolean;
}

/** Respuesta de POST /crear-cuenta: solo el id, sin token (decisión del dueño). */
export type RegisterResult = {
	user_id: string;
}

/** Respuesta de POST /ingresar: identidad completa; la sesión queda en cookie posta_sid.
 *  `restaurada` solo viene cuando el login revirtió una baja voluntaria vigente (AUTH-12).
 *  `terminos_aceptados=false` cuando subió la versión: hay que aceptar en /normas/terminos?pendiente=1 (LEG-01). */
export type LoginResult = {
	user_id: string;
	username: string;
	tipo_cuenta: string;
	rol: string;
	restaurada?: boolean;
	terminos_aceptados?: boolean;
	terminos_version?: string;
	/** 2FA-01: presente cuando la clave es correcta pero falta el código TOTP. */
	desafio?: string;
}

/** Respuesta de GET /auth/me: identidad completa de la sesión vigente. */
export type MeResult = {
	user_id: string;
	username: string;
	tipo_cuenta: string;
	rol: string;
	email_verificado?: boolean;
	terminos_aceptados: boolean;
	terminos_version: string;
}

/** Registro, login, identidad y logout contra la API real (sesión por cookie). */
export const authApi = {
	/** Crea la cuenta (canónica AUTH-01); el backend responde 201 con `{user_id}` (no loguea). */
	register: (input: RegisterInput): Promise<RegisterResult> =>
		http.post<RegisterResult>(Rutas.Register.path(), input),

	/** Inicia sesión con username o email; 200 `{user_id,username,tipo_cuenta,rol}` + cookie. */
	login: (identifier: string, password: string, recordarme: boolean): Promise<LoginResult> =>
		http.post<LoginResult>(Rutas.Login.path(), { identifier, password, recordarme }),

	/** Identidad de la sesión vigente; 401 sin sesión (visitante). */
	me: (): Promise<MeResult> => http.get<MeResult>(Rutas.SessionMe.path()),

	/** Cierra la sesión: revoca y limpia la cookie en el backend. */
	logout: (): Promise<void> => http.del(Rutas.Logout.path())
};

/** Segundo factor TOTP (2FA-01): alta, activación, baja y desafío del login. */
export const twoFactorApi = {
	/** Genera el secreto (se muestra una sola vez para cargarlo en la app). */
	setup: (): Promise<{ secreto: string; url: string }> =>
		http.post<{ secreto: string; url: string }>(Rutas.SetupTwoFactor.path(), {}),

	/** Activa el factor tras probar un código válido de la app. */
	enable: (code: string): Promise<{ activo: boolean }> =>
		http.patch<{ activo: boolean }>(Rutas.UpdateTwoFactor.path(), { activo: true, codigo: code }),

	/** Apaga el factor tras probar un código válido de la app (borra el secreto). */
	disable: (code: string): Promise<{ activo: boolean }> =>
		http.patch<{ activo: boolean }>(Rutas.UpdateTwoFactor.path(), { activo: false, codigo: code }),

	/** Completa el login con desafío: verifica el código y abre la sesión. */
	challenge: (challengeId: string, code: string, remember: boolean): Promise<LoginResult> =>
		http.post<LoginResult>(Rutas.ConfirmChallenge.path(), { desafio: challengeId, codigo: code, recordarme: remember }),

	/** Dice si el segundo factor está activo para la sesión vigente. */
	status: (): Promise<{ activo: boolean }> =>
		http.get<{ activo: boolean }>(Rutas.TwoFactorStatus.path())
};

/** Una instancia de sesión: una familia de tokens (una pestaña, una ventana). */
export type SessionInstance = {
	family_id: string;
	actual: boolean;
	creada: string;
	ultima: string;
};

/** Un dispositivo con sus instancias. La misma cuenta en el mismo aparato puede
 * tener varias sesiones abiertas; se muestran juntas porque para la persona es
 * el mismo dispositivo. */
export type SessionActive = {
	clave: string;
	etiqueta: string;
	navegador: string;
	sistema: string;
	plataforma: 'windows' | 'macos' | 'linux' | 'android' | 'ios' | 'chromeos' | 'desconocido';
	forma: 'escritorio' | 'movil' | 'tablet' | 'desconocido';
	cliente: 'navegador' | 'app' | 'programa' | 'desconocido';
	modelo: string | null;
	ip: string | null;
	ultima: string;
	primera: string;
	actual: boolean;
	agente: string;
	instancias: SessionInstance[];
};

/** Sesiones activas: lista por familia y cierre puntual o de las demás. */
export const sessionsApi = {
	/** Lista las familias session vigentes del usuario (la actual marcada). */
	listar: (): Promise<SessionActive[]> => http.get<SessionActive[]>(Rutas.ListSessions.path()),

	/** Cierra una familia; si es la actual, el backend limpia la cookie (logout). */
	cerrarUna: (familia: string): Promise<{ cerrada: boolean; actual: boolean }> =>
		http.del<{ cerrada: boolean; actual: boolean }>(Rutas.CloseSession.path({ family: familia })),

	/** Cierra todas las familias menos la actual. */
	cerrarOtras: (): Promise<{ cerradas: number }> => http.del<{ cerradas: number }>(Rutas.CloseOtherSessions.path())
};

/** Salida del pedido de código: segundos hasta que vence (15 min = 900). */
export type VerifyRequestResult = {
	expires_in_secs: number;
}

/** Salida de la confirmación: siempre true si no falló. */
export type VerifyConfirmResult = {
	verificado: boolean;
}

/** Verificación de email/teléfono: pide código de 6 dígitos y lo confirma.
 *  Request lleva `{value}`, confirm solo `{code}` (el destino sale de la sesión). */
export const verifyApi = {
	/** Manda el correo con el enlace de verificación (202, `{expires_in_secs}`). */
	pedirEmail: (value: string): Promise<VerifyRequestResult> =>
		http.post<VerifyRequestResult>(Rutas.RequestVerification.path(), { value }),

	/** Confirma con el token del enlace (200, `{verificado}`). */
	confirmarEmail: (token: string): Promise<VerifyConfirmResult> =>
		http.patch<VerifyConfirmResult>(Rutas.ConfirmVerification.path(), { token }),

};

/** Cuenta propia: cambio de clave y email (AUTH-11). */
export const accountApi = {
	/** Lee mi email actual con su estado de verificación. */
	contactInfo: (): Promise<{ email: string; email_verificado: boolean }> =>
		http.get<{ email: string; email_verificado: boolean }>(Rutas.ContactInfo.path()),
	/** Cambia la clave verificando la actual; revoca las otras sesiones. */
	cambiarKey: (actual: string, nueva: string): Promise<{ cambiada: boolean; cerradas: number }> =>
		http.patch<{ cambiada: boolean; cerradas: number }>(Rutas.ChangePassword.path(), { actual, nueva }),

	/** Pide el cambio de email: actualiza el contacto y manda el código al email nuevo. */
	pedirEmail: (password: string, email: string): Promise<VerifyRequestResult> =>
		http.patch<VerifyRequestResult>(Rutas.UpdateContact.path(), { password, email }),

	/** Confirma el cambio de email con el token del enlace. */
	confirmarEmail: (token: string): Promise<{ email: string }> =>
		http.patch<{ verificado: boolean; email: string }>(Rutas.ConfirmVerification.path(), { token }),

	/** Baja voluntaria (AUTH-17): verifica la clave + confirmación BAJA, revoca todo y reserva la caja 30 días. */
	darDeBaja: (password: string): Promise<{ baja: boolean; dias_restaurar: number }> =>
		http.del<{ baja: boolean; dias_restaurar: number }>(Rutas.SelfDelete.path(), { password, confirmacion: 'BAJA' })
};
/** Salida del pedido de recovery: segundos hasta que vence (60 min = 3600). */
export type RecoveryRequestResult = {
	expires_in_secs: number;
}

/** Salida del reseteo: siempre true si no falló. */
export type RecoveryResetResult = {
	reset: boolean;
}

/** Recupero de clave: pedido siempre 200 (sin oráculo) y reseteo con token.
 *  El token llega al email registrado (canal de mentira al log del backend). */
export const recoveryApi = {
	/** Pide token de recovery para el email (200, `{expires_in_secs}`). */
	pedir: (email: string): Promise<RecoveryRequestResult> =>
		http.post<RecoveryRequestResult>(Rutas.RequestAccountRecovery.path(), { email }),

	/** Resetea la clave con el token (200, `{reset}`); clave fuerte como en registro. */
	resetear: (
		token: string,
		new_password: string,
		cerrarSesiones = true
	): Promise<RecoveryResetResult> =>
		http.post<RecoveryResetResult>(Rutas.ResetAccountRecovery.path(), {
			token,
			new_password,
			cerrar_sesiones: cerrarSesiones
		})
};

/** Entrada sin clave: un navegador pide un código y un dispositivo lo autoriza. */
export const pareoApi = {
	/** Pide un código nuevo (sin sesión). */
	crear: (): Promise<{ codigo: string; expira_en: number; url?: string }> =>
		http.post<{ codigo: string; expira_en: number; url?: string }>(Rutas.CrearPareo.path(), {}),

	/** Consulta el estado; cuando está autorizado, el servidor abre la sesión. */
	estado: (codigo: string): Promise<{ estado: 'pendiente' | 'vencido' | 'listo'; username?: string }> =>
		http.get<{ estado: 'pendiente' | 'vencido' | 'listo'; username?: string }>(Rutas.EstadoPareo.path({ codigo })),

	/** Qué navegador pide entrar (para la pantalla de autorización). */
	vista: (codigo: string): Promise<{ estado: string; agente: string | null }> =>
		http.get<{ estado: string; agente: string | null }>(Rutas.FichaPareo.path({ codigo })),

	/** Autoriza desde el dispositivo que ya tiene sesión. */
	autorizar: (codigo: string): Promise<{ autorizado: boolean; motivo?: string }> =>
		http.post<{ autorizado: boolean; motivo?: string }>(Rutas.AutorizarPareo.path({ codigo }), {})
};

/** Ficha de la cuenta: todos los datos, menos la contraseña. */
export type FichaCuenta = {
	username: string;
	email: string;
	email_verificado: boolean;
	tipo_cuenta: string;
	foto_url: string | null;
	bio: string | null;
	alta: string;
	visibilidad: string | null;
	sexo: string | null;
	nombres: { first_name: string; middle_names: string[]; last_names: string[] };
};

/** Lo que se puede cambiar desde la ficha. */
export type ParcheCuenta = {
	username?: string;
	sexo?: string;
	first_name?: string;
	middle_names?: string[];
	last_names?: string[];
	bio?: string | null;
	foto_url?: string | null;
};

/** Mis datos: leer la ficha completa y guardar lo que cambie. */
export const datosApi = {
	/** Lee la ficha completa. */
	leer: (): Promise<FichaCuenta> => http.get<FichaCuenta>(Rutas.FichaCuenta.path()),

	/** Guarda lo que venga; lo que no viene no se toca. */
	guardar: (parche: ParcheCuenta): Promise<FichaCuenta> =>
		http.patch<FichaCuenta>(Rutas.GuardarDatos.path(), parche as Record<string, unknown>)
};
