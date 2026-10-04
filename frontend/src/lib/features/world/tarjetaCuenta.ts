// TYPE: Functional
// ROLE: Lógica testeable de la tarjeta de cuenta (DIS-17)
// RESPONSIBILITY: Recortar atributos y proteger cuentas privadas de fetches de datos.
// MAIN OPERATION: puedeTraerDatosCuenta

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
