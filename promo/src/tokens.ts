// TYPE: Contract
// ROLE: Tokens de color DIS-01 para el paquete promo
// RESPONSIBILITY: Fuente única de colores del marco (copia de frontend/src/app.css)
// DEFINED: PAPER_SUNKEN, PAPER_RAISED, INK_200, INK_300, INK_900

/**
 * Tokens de color tomados de `frontend/src/app.css` (`@theme`, DIS-01).
 * Fuente verificable: `grep -n "color-paper-sunken\|color-ink-" frontend/src/app.css`.
 * No se importan desde `frontend/src` (prohibido); esta es la única copia
 * autorizada dentro de `promo/`. No agregar colores nuevos.
 */

/** Suelo del mapa / fondo de la marca. */
export const PAPER_SUNKEN = "#ebe6db";
/** Superficie elevada: barra de la ventana. */
export const PAPER_RAISED = "#fdfcf9";
/** Trama isométrica tenue. */
export const INK_200 = "#dad4c7";
/** Puntos neutros de la barra. */
export const INK_300 = "#b7b0a2";
/** Contorno del marco de teléfono. */
export const INK_900 = "#1e1c18";
