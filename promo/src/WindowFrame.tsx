// TYPE: Functional
// ROLE: Marco de ventana del video promo sobre fondo de la marca
// RESPONSIBILITY: Enmarcar la app en ventana wide 16:9 o teléfono tall 9:16
// MAIN OPERATION: WindowFrame — fondo paper-sunken con trama y ventana según formato

import type { CSSProperties, ReactNode } from "react";
import { INK_200, INK_300, INK_900, PAPER_RAISED, PAPER_SUNKEN } from "./tokens.js";

/** Formato del marco: ventana de navegador o teléfono. */
export type WindowFormat = "wide" | "tall";

/** Propiedades del marco de ventana. */
export type Props = {
	/** Formato a renderizar. */
	format: WindowFormat;
	/** Dominio visible en la barra (wide). */
	domain?: string;
	/** Contenido de la aplicación dentro de la ventana. */
	children: ReactNode;
};

/** Origen público por defecto cuando no se pasa `domain`. */
export const DEFAULT_DOMAIN = "posta.local";

const grid = `url("data:image/svg+xml,${encodeURIComponent(
	`<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44"><path d="M0 44 L44 0 M0 0 L44 44" stroke="${INK_200}" stroke-opacity="0.6" stroke-width="1"/></svg>`,
)}")`;

const dots = [0, 1, 2];

/**
 * Presenta la aplicación enmarcada sobre el fondo de la marca.
 * @param props Formato, dominio y contenido; @returns Fondo, ventana y contenido.
 */
export const WindowFrame = ({ format, domain = DEFAULT_DOMAIN, children }: Props) => {
	const frameStyle: CSSProperties =
		format === "wide"
			? { width: "82%", aspectRatio: "16 / 9", borderRadius: 12 }
			: {
					width: "92%",
					aspectRatio: "9 / 16",
					borderRadius: 36,
					border: `8px solid ${INK_900}`,
				};
	return (
		<div
			data-format={format}
			style={{
				width: "100%",
				height: "100%",
				display: "flex",
				alignItems: "center",
				justifyContent: "center",
				backgroundColor: PAPER_SUNKEN,
				backgroundImage: grid,
			}}
		>
			<div
				style={{
					...frameStyle,
					overflow: "hidden",
					backgroundColor: PAPER_RAISED,
					boxShadow:
						"0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)",
					display: "flex",
					flexDirection: "column",
				}}
			>
				{format === "wide" && (
					<div
						style={{
							height: 36,
							flexShrink: 0,
							display: "flex",
							alignItems: "center",
							paddingLeft: 12,
							paddingRight: 12,
							backgroundColor: PAPER_RAISED,
							position: "relative",
						}}
					>
						<div style={{ display: "flex", gap: 8 }}>
							{dots.map((dot) => (
								<span
									key={dot}
									style={{ width: 10, height: 10, borderRadius: "50%", backgroundColor: INK_300 }}
								/>
							))}
						</div>
						<span
							style={{
								position: "absolute",
								left: "50%",
								transform: "translateX(-50%)",
								fontSize: 12,
								color: INK_900,
							}}
						>
							{domain}
						</span>
					</div>
				)}
				<div style={{ flex: 1, minHeight: 0 }}>{children}</div>
			</div>
		</div>
	);
};
