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
export const etiquetaPestana = (p: PestanaPerfil): string => {
	return p === 'postas' ? 'Postas' : 'Sobre mí';
}

// Propósito: la bio se muestra hasta 3 líneas y el resto va tras "Ver más".
// Qué falla si: bio vacía o corta. Efecto: no se recorta ni se ofrece ver más.
export const recortarBio = (bio: string | null): { visible: string | null; recortada: boolean } => {
	const texto = bio?.trim() ? bio.trim() : null;
	if (!texto) return { visible: null, recortada: false };
	const lineas = texto.split('\n');
	if (lineas.length <= BIO_LINEAS) return { visible: texto, recortada: false };
	return { visible: lineas.slice(0, BIO_LINEAS).join('\n'), recortada: true };
}

// Propósito: "Se unió en octubre de 2026" desde el alta ISO del perfil.
// Qué falla si: alta nula o inválida. Efecto: null y la vista oculta la línea.
export const formatearAlta = (alta: string | null | undefined): string | null => {
	if (!alta) return null;
	const d = new Date(alta);
	if (Number.isNaN(d.getTime())) return null;
	const mes = d.toLocaleString('es-AR', { month: 'long', timeZone: 'UTC' });
	const anio = d.getUTCFullYear();
	return `${mes} de ${anio}`;
}

// Propósito: el propio perfil ve Editar y sus ocultos con candado; el ajeno no.
// Qué falla si: perfil nulo. Efecto: false, sin Editar ni ocultos.
export const esPerfilPropio = (perfilUsername: string | null, sesionUsername: string | null, autenticado: boolean): boolean => {
	if (!autenticado || !perfilUsername || !sesionUsername) return false;
	return perfilUsername.toLowerCase() === sesionUsername.toLowerCase();
}
