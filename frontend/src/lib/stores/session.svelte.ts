/**
 * @module session
 * @description Sesión del usuario en el cliente — identidad para el backend
 *              y ownership (`esAutor`). Hoy usa el id de desarrollo; cuando
 *              exista auth real guardará token + usuario y `http` mandará
 *              `Bearer` sin que ninguna feature cambie.
 *
 * @example
 * ```svelte
 * <script>
 *   import { session } from '$lib/stores/session.svelte';
 * </script>
 * {#if session.esAutor(cartel.author_id)}…{/if}
 * ```
 */

/** Identidad temporal del dueño mientras no exista auth. */
const DEV_USER_ID = '85db5954-07eb-4049-9910-c1f5fab73771';

export interface SessionUser {
	id: string;
	username: string;
}

let token = $state<string | null>(null);
let user = $state<SessionUser | null>(null);

/** Sesión actual: identidad, auth para `http` y ownership. */
export const session = {
	/** Id de usuario efectivo (sesión o desarrollo). */
	get userId(): string {
		return user?.id ?? DEV_USER_ID;
	},

	/** Token Bearer cuando exista auth; `null` hoy. */
	get token(): string | null {
		return token;
	},

	/** Usuario logueado; `null` hoy. */
	get user(): SessionUser | null {
		return user;
	},

	/** Headers de auth para `http`: Bearer si hay token, X-Dev-User si no. */
	authHeaders(): { token: string | null; devUserId: string | null } {
		if (token) return { token, devUserId: null };
		return { token: null, devUserId: this.userId };
	},

	/** ¿Este author_id es el usuario actual? (la autorización real es del backend). */
	esAutor(authorId: string): boolean {
		return authorId === this.userId;
	},

	/** Guarda una sesión real (auth futuro). */
	signIn(nextToken: string, nextUser: SessionUser): void {
		token = nextToken;
		user = nextUser;
	},

	/** Cierra la sesión. */
	signOut(): void {
		token = null;
		user = null;
	}
};
