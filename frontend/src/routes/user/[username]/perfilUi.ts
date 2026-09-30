// TYPE: Functional
// ROLE: Lógica pura del layout del perfil (UI-10) sin Svelte ni DOM
// RESPONSIBILITY: Recorte de bio y etiquetas de pestañas del perfil
// MAIN OPERATION: recortarBio (bio hasta N líneas con "Ver más")

/** Cantidad de líneas visibles de la bio antes de "Ver más" (UI-10). */
export const BIO_LINEAS = 3;

/** Pestañas del perfil (Grupos llega con GRUP-01, fuera de TFI). */
export const PESTANAS = ['postas', 'sobre-mi'] as const;
export type PestanaPerfil = (typeof PESTANAS)[number];

/** Etiqueta visible de cada pestaña. */
export function etiquetaPestana(p: PestanaPerfil): string {
	return p === 'postas' ? 'Postas' : 'Sobre mí';
}

// Propósito: la bio se muestra hasta 3 líneas y el resto va tras "Ver más".
// Qué falla si: bio vacía o corta. Efecto: no se recorta ni se ofrece ver más.
export function recortarBio(bio: string | null): { visible: string | null; recortada: boolean } {
	const texto = bio?.trim() ? bio.trim() : null;
	if (!texto) return { visible: null, recortada: false };
	const lineas = texto.split('\n');
	if (lineas.length <= BIO_LINEAS) return { visible: texto, recortada: false };
	return { visible: lineas.slice(0, BIO_LINEAS).join('\n'), recortada: true };
}
