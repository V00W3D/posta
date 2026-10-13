// TYPE: Functional
// ROLE: ver marcador original abajo.
// RESPONSIBILITY: extraído de logic.ts (R4: un archivo por responsabilidad).

/** Mínimo de la posta para decidir edición en cliente (autor o grupo). */
export type PostEditableMin = {
	author_id: string;
	grupo_slug?: string | null;
}

/**
 * Propósito: no negar en cliente lo que el backend permite (posta de grupo
 * con permiso 'publicar' se edita aunque no seas el autor). Sin grupo, solo
 * el autor edita; sin sesión nunca se muestra el editor.
 * Lo que falla si miente: un editor de grupo vería "no disponible" (falso
 * 404) o un ajeno vería el formulario (oráculo). Efecto: booleano puro.
 */
/** Símbolo exportado `puedeEditarEnCliente`. */
export const puedeEditarEnCliente = (
	post: PostEditableMin | null | undefined,
	userId: string
): boolean => {
	if (!post || !userId) return false;
	if (post.author_id === userId) return true;
	// Con grupo el backend decide (puedeActuarComo 'publicar'); el cliente deja intentar.
	if (post.grupo_slug) return true;
	return false;
}
