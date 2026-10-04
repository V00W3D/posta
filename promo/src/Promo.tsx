// TYPE: Functional
// ROLE: Composición mínima del video promo (placeholder de PROMO-08)
// RESPONSIBILITY: Exponer la composición raíz que compila en Remotion
// MAIN OPERATION: Promo — muestra WindowFrame en el formato pedido

import { AbsoluteFill } from "remotion";
import { WindowFrame, type WindowFormat } from "./WindowFrame.js";

/** Tipo de propiedades de la composición promo. */
export type Props = {
	/** Título visible dentro de la ventana. */
	title: string;
	/** Formato del marco a mostrar. */
	format: WindowFormat;
};

/**
 * Cuadro mínimo del video promo con el marco en ambos formatos.
 * @param props Título y formato; @returns Elemento React de la composición.
 */
export const Promo = ({ title, format }: Props) => (
	<AbsoluteFill>
		<WindowFrame format={format}>
			<div
				style={{
					width: "100%",
					height: "100%",
					display: "flex",
					alignItems: "center",
					justifyContent: "center",
				}}
			>
				<h1>{title}</h1>
			</div>
		</WindowFrame>
	</AbsoluteFill>
);
