// TYPE: Functional
// ROLE: Geometría, LOD, zonas y estados de la caja DIS-05 (parcela 160×160).
// RESPONSIBILITY: Solo decidir qué se dibuja/lee por caja según zoom y estado.
// MAIN OPERATION: lodDe (nivel de detalle) + geometriaParcela + zonasCaja + etiquetaCaja.

/** Parcela 160×160 a zoom 1; calles 16; avenida 32 cada 8 parcelas. */
export const PARCELA = 160;
export const CALLE = 16;
export const AVENIDA = 32;
/** Cada cuántas parcelas aparece una avenida de 32 px. */
export const AVENIDA_CADA = 8;
/** Lado del cubo iso en px de mundo a zoom 1 (reemplaza la medida anterior). */
export const LADO_CUBO = 128;
export const TECHO = { w: 128, h: 28, oscurecer: 0.12 } as const;
export const LATERAL = { w: 20, oscurecer: 0.22 } as const;
/** Sombra de la caja: largo en px y opacidad. */
export const SOMBRA = { largo: 32, alfa: 0.18 } as const;
/** Ancho del marco de foto en la caja (px de mundo a zoom 1). */
export const FOTO_MARCO = 44;
/** Tamaño mínimo legible de texto en px; bajo esto no se dibuja texto. */
export const TEXTO_MIN_PX = 9;

/** Nivel de detalle de la caja según zoom (DIS-05). */
export type Lod = 'techo' | 'foto' | 'texto' | 'completa';
/** Propósito: zoom → nivel de detalle DIS-05. Decide qué zonas existen. Falla si: dibuja texto <9px. */
export const lodDe = (zoom: number): Lod => {
	if (zoom < 0.4) return 'techo';
	if (zoom < 0.8) return 'foto';
	if (zoom < 1.4) return 'texto';
	return 'completa';
}

/** Zona de la grilla 3×3 de la caja (arriba/izq/centro/der/abajo). */
export type ZonaCaja = 'AI' | 'AC' | 'AD' | 'CI' | 'CC' | 'CD' | 'BI' | 'BC' | 'BD';
/** Propósito: zonas visibles por LOD. Falla si: muestra papelitos o texto a zoom bajo. */
export const visibleZones = (lod: Lod, is_private: boolean): ZonaCaja[] => {
	if (is_private) {
		if (lod === 'techo') return ['AC'];
		return ['AC', 'AD', 'BC', 'BD'];
	}
	switch (lod) {
		case 'techo':
			return ['AC'];
		case 'foto':
			return ['AC', 'CI', 'BC', 'BD'];
		case 'texto':
			return ['AI', 'AC', 'AD', 'CI', 'CC', 'BI', 'BC', 'BD'];
		case 'completa':
			return ['AI', 'AC', 'AD', 'CI', 'CC', 'CD', 'BI', 'BC', 'BD'];
	}
}

/** Paso de grilla con calles y avenidas (px de mundo a zoom 1). */
export const plotStep = (indice: number): number => {
	const avenidaAntes = Math.floor(indice / AVENIDA_CADA) * AVENIDA;
	return indice * (PARCELA + CALLE) + avenidaAntes;
}

/** Propósito: esquina de suelo de la parcela. Falla si: diverge del hit-test. */
export const plotGeometry = (x: number, y: number): { sx: number; sy: number; lado: number } => {
	return { sx: plotStep(x), sy: plotStep(y), lado: PARCELA };
}

/** Estado visual de la caja (hover, selección, búsqueda, privada, etc.). */
export type BoxStatus =
	| 'normal'
	| 'hover'
	| 'seleccionada'
	| 'busca'
	| 'no-coincide'
	| 'privada'
	| 'cargando'
	| 'propia'
	| 'solar'
	| 'baja';

/** Propósito: opacidad/atenuación por estado. No-coincide atenúa al 35%. */
export const statusAlpha = (status: BoxStatus): number => {
	if (status === 'no-coincide') return 0.35;
	return 1;
}

/** Texto efectivo en px; nunca dibujar bajo 9px. */
export const legibleText = (pxBase: number, zoom: number): boolean => {
	return pxBase * zoom >= TEXTO_MIN_PX;
}

/** Recorta nombre a 14 caracteres + … y atributo a 20. */
export const truncateName = (name: string): string => {
	const t = name.trim();
	return t.length > 14 ? t.slice(0, 14) + '…' : t;
}
/**
 * Recorta un valor de atributo a 20 caracteres + ….
 * @param value Valor a recortar.
 * @returns Valor recortado.
 */
/** Símbolo exportado `truncateAttribute`. */
export const truncateAttribute = (value: string): string => {
	const t = value.trim();
	return t.length > 20 ? t.slice(0, 20) + '…' : t;
}

/** Papelitos mini: hasta 3 + cuarto "+N". */
export const miniPosts = (n: number): { minis: number; resto: number } => {
	if (n <= 3) return { minis: Math.max(0, n), resto: 0 };
	return { minis: 3, resto: n - 3 };
}

/** Datos mínimos de una caja para decidir geometría y visibilidad. */
export type BoxData = {
	username: string;
	tipo?: string | null;
	tipo_cuenta?: string | null;
	n_posts: number;
	privada?: boolean;
	baja?: boolean;
	libre?: boolean;
}

/** Propósito: qué dato puede ver canvas/DOM. Privada/baja/libre nunca exponen nombre, foto ni atributos. */
export const visibleData = <T extends { foto_url?: unknown; bio?: unknown; atributos?: unknown; name?: unknown }>(
	box: BoxData,
	data: T
): T | Record<string, never> => {
	if (box.privada || box.baja || box.libre) return {};
	return data;
}

/** Propósito: foto solo si hay LOD con foto, hay URL y no es privada/baja/libre. Con CORS anónimo (MED-01). */
export const canShowPhoto = (box: BoxData, lod: Lod, photoUrl: string | null | undefined): boolean => {
	if (!photoUrl) return false;
	if (box.privada || box.baja || box.libre) return false;
	return lod === 'foto' || lod === 'texto' || lod === 'completa';
}

/** Propósito: etiqueta accesible sin filtrar datos privados. */
export const labelCaja = (box: BoxData): string => {
	if (box.libre) return 'Solar libre';
	if (box.baja) return 'Caja dada de baja';
	if (box.privada) return 'Caja privada';
	const type = box.tipo === 'grupo' ? 'grupo' : box.tipo_cuenta === 'empresa' ? 'empresa' : 'persona';
	return `Caja de @${box.username}, ${type}, con ${box.n_posts} postas`;
}
