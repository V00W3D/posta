// TYPE: Functional
// ROLE: Lógica testeable de la tarjeta de cuenta (DIS-17)
// RESPONSIBILITY: Decidir lado, sujetar a la pantalla, recortar atributos y
//                  proteger cuentas privadas de fetches de datos.
// MAIN OPERATION: ladoTarjeta + sujetarTarjeta + puedeTraerDatosCuenta

/** Ancho fijo de la tarjeta en px (la card manda 300). */
export const ANCHO_TARJETA = 300;
/** Largo de la flecha hacia el cubo en px. */
export const FLECHA_TARJETA = 8;
/** Máximo de atributos visibles en la tarjeta. */
export const MAX_ATRIBUTOS_TARJETA = 3;
/** Alto máximo de la hoja inferior en celular (% de la pantalla). */
export const MAX_HOJA_TARJETA = 45;

export type LadoTarjeta = 'derecha' | 'izquierda';

/**
 * Propósito: elegir a qué lado del cubo va la tarjeta.
 * Decide: derecha si entran los 300 px, si no izquierda.
 * Si falla (número inválido), devuelve izquierda para no tapar el cubo.
 */
/** Símbolo exportado `ladoTarjeta`. */
export const ladoTarjeta = (espacioDerechaPx: number): LadoTarjeta => {
	if (!Number.isFinite(espacioDerechaPx)) return 'izquierda';
	return espacioDerechaPx >= ANCHO_TARJETA ? 'derecha' : 'izquierda';
}

/** Punto 2D en px de pantalla para anclar la tarjeta de cuenta. */
export type Punto = {
	x: number;
	y: number;
}

/**
 * Propósito: sujetar la tarjeta dentro de la pantalla.
 * Decide: recorta left/top para que los 300 px nunca se salgan.
 * Si falla, devuelve {x:0,y:0} antes que una posición fuera de pantalla.
 */
/** Símbolo exportado `sujetarTarjeta`. */
export const sujetarTarjeta = (
	ancla: Punto,
	lado: LadoTarjeta,
	view: { ancho: number; alto: number },
	altoEstimado = 320
): Punto => {
	const viewWidth = Math.max(0, view.ancho);
	const viewHeight = Math.max(0, view.alto);
	let x = lado === 'derecha' ? ancla.x + FLECHA_TARJETA : ancla.x - ANCHO_TARJETA - FLECHA_TARJETA;
	x = Math.min(Math.max(0, x), Math.max(0, viewWidth - ANCHO_TARJETA));
	let y = ancla.y - altoEstimado / 2;
	y = Math.min(Math.max(0, y), Math.max(0, viewHeight - altoEstimado));
	return { x: Math.round(x), y: Math.round(y) };
}

/**
 * Propósito: no llamar a ningún endpoint de datos ante una cuenta privada.
 * Decide: solo trae perfil/atributos/feed cuando ni la parcela ni el perfil
 * la marcan privada. De una privada solo se muestra `@usuario` (UI-11 §2).
 * Si falla (duda), no trae nada: mostrar de menos es seguro.
 */
/** Símbolo exportado `puedeTraerDatosCuenta`. */
export const puedeTraerDatosCuenta = (privatePlot: boolean, privateProfile = false): boolean => {
	return !privatePlot && !privateProfile;
}

/**
 * Propósito: recortar los atributos visibles a los 3 que la card permite.
 * Decide: conserva el orden y corta en MAX_ATRIBUTOS_TARJETA.
 */
export const atributosTarjeta = <T>(attributes: T[]): T[] => {
	return attributes.slice(0, MAX_ATRIBUTOS_TARJETA);
}
