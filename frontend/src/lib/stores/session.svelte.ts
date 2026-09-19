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
 * {#if session.esAutor(posta.author_id)}…{/if}
 * ```
 */

/**
 * Id de desarrollo: solo existe en `vite dev` (`import.meta.env.DEV`) y
 * sale de `VITE_DEV_USER_ID` (.env). En el bundle de producción esta rama
 * no existe: sin sesión no hay identidad.
 */
function devUserId(): string {
	if (!import.meta.env.DEV) return '';
	const v = import.meta.env.VITE_DEV_USER_ID;
	if (typeof v === 'string' && v) return v;
	// Fallback documentado para `bun run dev` sin .env.
	return '85db5954-07eb-4049-9910-c1f5fab73771';
}

/** Token Bearer futuro (nadie lo setea hasta la pantalla de login). */
let token = $state<string | null>(null);

/** Sesión actual: identidad, auth para `http` y ownership. */
export const session = {
	/** Id de usuario efectivo (desarrollo). Vacío en prod sin login. */
	get userId(): string {
		return devUserId();
	},

	/** Headers de auth para `http`: Bearer si hay token, X-Dev-User si no. */
	authHeaders(): { token: string | null; devUserId: string | null } {
		if (token) return { token, devUserId: null };
		return { token: null, devUserId: this.userId };
	},

	/** ¿Este author_id es el usuario actual? (la autorización real es del backend). */
	esAutor(authorId: string): boolean {
		return authorId === this.userId;
	}
};
