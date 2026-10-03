// TYPE: Functional
// ROLE: Lógica pura del layout del perfil (UI-12) sin Svelte ni DOM
// RESPONSIBILITY: Recorte de bio, etiquetas de pestañas y fecha de alta del perfil
// MAIN OPERATION: recortarBio (bio hasta N líneas con "Ver más")

/** Cantidad de líneas visibles de la bio antes de "Ver más" (UI-12). */
export const BIO_LINEAS = 3;

/** Pestañas del perfil (Grupos llega con GRUP-01, fuera de TFI). */
export const PESTANAS = ['postas', 'sobre-mi'] as const;
export type PestanaPerfil = (typeof PESTANAS)[number];

/** Etiqueta visible de cada pestaña. */
export const etiquetaPestana = (tab: PestanaPerfil): string => {
	return tab === 'postas' ? 'Postas' : 'Sobre mí';
}

// Propósito: la bio se muestra hasta 3 líneas y el resto va tras "Ver más".
// Qué falla si: bio vacía o corta. Efecto: no se recorta ni se ofrece ver más.
export const recortarBio = (bio: string | null): { visible: string | null; recortada: boolean } => {
	const text = bio?.trim() ? bio.trim() : null;
	if (!text) return { visible: null, recortada: false };
	const lines = text.split('\n');
	if (lines.length <= BIO_LINEAS) return { visible: text, recortada: false };
	return { visible: lines.slice(0, BIO_LINEAS).join('\n'), recortada: true };
}

// Propósito: "Se unió en octubre de 2026" desde el alta ISO del perfil.
// Qué falla si: alta nula o inválida. Efecto: null y la vista oculta la línea.
export const formatearAlta = (joinedAt: string | null | undefined): string | null => {
	if (!joinedAt) return null;
	const date = new Date(joinedAt);
	if (Number.isNaN(date.getTime())) return null;
	const month = date.toLocaleString('es-AR', { month: 'long', timeZone: 'UTC' });
	const year = date.getUTCFullYear();
	return `${month} de ${year}`;
}

// Propósito: el propio perfil ve Editar y sus ocultos con candado; el ajeno no.
// Qué falla si: perfil nulo. Efecto: false, sin Editar ni ocultos.
export const esPerfilPropio = (profileUsername: string | null, sessionUsername: string | null, isAuthenticated: boolean): boolean => {
	if (!isAuthenticated || !profileUsername || !sessionUsername) return false;
	return profileUsername.toLowerCase() === sessionUsername.toLowerCase();
}
