// TYPE: Functional
// ROLE: Composición mínima del video promo (placeholder de PROMO-08)
// RESPONSIBILITY: Exponer la composición raíz que compila en Remotion
// MAIN OPERATION: Promo — cuadro titular de 3 segundos

import { AbsoluteFill } from "remotion";

/** Tipo de propiedades de la composición promo. */
export type Props = {
	/** Título visible en el cuadro inicial. */
	title: string;
};

/**
 * Cuadro titular mínimo del video promo.
 * @param props Título a mostrar; @returns Elemento React de la composición.
 */
export const Promo = ({ title }: Props) => (
	<AbsoluteFill
		style={{ backgroundColor: "#111", color: "#fff", justifyContent: "center", alignItems: "center" }}
	>
		<h1>{title}</h1>
	</AbsoluteFill>
);
