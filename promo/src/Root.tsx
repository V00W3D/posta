// TYPE: Functional
// ROLE: Registro de composiciones Remotion del paquete promo
// RESPONSIBILITY: Declarar las composiciones disponibles en Remotion Studio
// MAIN OPERATION: RemotionRoot — registra la composición Promo

import { Composition } from "remotion";
import { Promo } from "./Promo.js";

/**
 * Raíz de composiciones Remotion del video promo.
 * @returns Composiciones registradas para Studio y render.
 */
export const RemotionRoot = () => (
	<Composition
		id="Promo"
		component={Promo}
		durationInFrames={90}
		fps={30}
		width={1920}
		height={1080}
		defaultProps={{ title: "Posta" }}
	/>
);
