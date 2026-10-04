// TYPE: Functional
// ROLE: Geometría, LOD, zonas y estados de la caja DIS-05 (parcela 160×160).
// RESPONSIBILITY: Solo decidir qué se dibuja/lee por caja según zoom y estado.
// MAIN OPERATION: lodDe (nivel de detalle) + geometriaParcela + zonasCaja + etiquetaCaja.

/** Nivel de detalle de la caja según zoom (DIS-05). */
export type Lod = 'techo' | 'foto' | 'texto' | 'completa';
/** Propósito: zoom → nivel de detalle DIS-05. Decide qué zonas existen. Falla si: dibuja texto <9px. */
export const lodDe = (zoom: number): Lod => {
	if (zoom < 0.4) return 'techo';
	if (zoom < 0.8) return 'foto';
	if (zoom < 1.4) return 'texto';
	return 'completa';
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
