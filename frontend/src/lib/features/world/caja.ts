// TYPE: Functional
// ROLE: Geometría, LOD, zonas y estados de la caja DIS-05 (parcela 160×160).
// RESPONSIBILITY: Solo decidir qué se dibuja/lee por caja según zoom y estado.
// MAIN OPERATION: lodDe (nivel de detalle) + geometriaParcela + zonasCaja + etiquetaCaja.

/** Parcela 160×160 a zoom 1; calles 16; avenida 32 cada 8 parcelas. */
export const PARCELA = 160;
export const CALLE = 16;
export const AVENIDA = 32;
export const AVENIDA_CADA = 8;
/** Lado del cubo iso en px de mundo a zoom 1 (reemplaza la medida anterior). */
export const LADO_CUBO = 128;
export const TECHO = { w: 128, h: 28, oscurecer: 0.12 } as const;
export const LATERAL = { w: 20, oscurecer: 0.22 } as const;
export const SOMBRA = { largo: 32, alfa: 0.18 } as const;
export const FOTO_MARCO = 44;
export const TEXTO_MIN_PX = 9;

export type Lod = 'techo' | 'foto' | 'texto' | 'completa';
/** Propósito: zoom → nivel de detalle DIS-05. Decide qué zonas existen. Falla si: dibuja texto <9px. */
export const lodDe = (zoom: number): Lod => {
	if (zoom < 0.4) return 'techo';
	if (zoom < 0.8) return 'foto';
	if (zoom < 1.4) return 'texto';
	return 'completa';
}

export type ZonaCaja = 'AI' | 'AC' | 'AD' | 'CI' | 'CC' | 'CD' | 'BI' | 'BC' | 'BD';
/** Propósito: zonas visibles por LOD. Falla si: muestra papelitos o texto a zoom bajo. */
export const zonasVisibles = (lod: Lod, privada: boolean): ZonaCaja[] => {
	if (privada) {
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
export const pasoParcela = (indice: number): number => {
	const avenidaAntes = Math.floor(indice / AVENIDA_CADA) * AVENIDA;
	return indice * (PARCELA + CALLE) + avenidaAntes;
}

/** Propósito: esquina de suelo de la parcela. Falla si: diverge del hit-test. */
export const geometriaParcela = (x: number, y: number): { sx: number; sy: number; lado: number } => {
	return { sx: pasoParcela(x), sy: pasoParcela(y), lado: PARCELA };
}

export type EstadoCaja =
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
export const alfaEstado = (estado: EstadoCaja): number => {
	if (estado === 'no-coincide') return 0.35;
	return 1;
}

/** Texto efectivo en px; nunca dibujar bajo 9px. */
export const textoLegible = (pxBase: number, zoom: number): boolean => {
	return pxBase * zoom >= TEXTO_MIN_PX;
}

/** Recorta nombre a 14 caracteres + … y atributo a 20. */
export const recortarNombre = (nombre: string): string => {
	const t = nombre.trim();
	return t.length > 14 ? t.slice(0, 14) + '…' : t;
}
export const recortarAtributo = (valor: string): string => {
	const t = valor.trim();
	return t.length > 20 ? t.slice(0, 20) + '…' : t;
}

/** Papelitos mini: hasta 3 + cuarto "+N". */
export const minisPostas = (n: number): { minis: number; resto: number } => {
	if (n <= 3) return { minis: Math.max(0, n), resto: 0 };
	return { minis: 3, resto: n - 3 };
}

export type DatoCaja = {
	username: string;
	tipo?: string | null;
	tipo_cuenta?: string | null;
	n_postas: number;
	privada?: boolean;
	baja?: boolean;
	libre?: boolean;
}

/** Propósito: qué dato puede ver canvas/DOM. Privada/baja/libre nunca exponen nombre, foto ni atributos. */
export const datoVisible = <T extends { foto_url?: unknown; bio?: unknown; atributos?: unknown; nombre?: unknown }>(
	caja: DatoCaja,
	dato: T
): T | Record<string, never> => {
	if (caja.privada || caja.baja || caja.libre) return {};
	return dato;
}

/** Propósito: foto solo si hay LOD con foto, hay URL y no es privada/baja/libre. Con CORS anónimo (MED-01). */
export const puedeFoto = (caja: DatoCaja, lod: Lod, fotoUrl: string | null | undefined): boolean => {
	if (!fotoUrl) return false;
	if (caja.privada || caja.baja || caja.libre) return false;
	return lod === 'foto' || lod === 'texto' || lod === 'completa';
}

/** Propósito: etiqueta accesible sin filtrar datos privados. */
export const etiquetaCaja = (caja: DatoCaja): string => {
	if (caja.libre) return 'Solar libre';
	if (caja.baja) return 'Caja dada de baja';
	if (caja.privada) return 'Caja privada';
	const tipo = caja.tipo === 'grupo' ? 'grupo' : caja.tipo_cuenta === 'empresa' ? 'empresa' : 'persona';
	return `Caja de @${caja.username}, ${tipo}, con ${caja.n_postas} postas`;
}
