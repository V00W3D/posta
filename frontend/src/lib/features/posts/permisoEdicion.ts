// TYPE: Functional
// ROLE: Decisión cliente de edición de postas (UI-10)
// RESPONSIBILITY: Decir si el cliente muestra el editor o el 404 sin oráculo
// MAIN OPERATION: puedeEditarEnCliente — autor sí; con grupo deja intentar (el backend 403 decide)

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
