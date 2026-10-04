// TYPE: Functional
// ROLE: Registro de composiciones Remotion del paquete promo
// RESPONSIBILITY: Declarar las composiciones disponibles en Remotion Studio
// MAIN OPERATION: RemotionRoot — registra Promo en formatos wide y tall

import { Composition } from "remotion";
import { Promo } from "./Promo.js";

/**
 * Raíz de composiciones Remotion del video promo.
 * @returns Composiciones wide 16:9 y tall 9:16 para Studio y render.
 */
export const RemotionRoot = () => (
	<>
		<Composition
			id="Promo"
			component={Promo}
			durationInFrames={90}
			fps={30}
			width={1920}
			height={1080}
			defaultProps={{ title: "Posta", format: "wide" }}
		/>
		<Composition
			id="PromoTall"
			component={Promo}
			durationInFrames={90}
			fps={30}
			width={1080}
			height={1920}
			defaultProps={{ title: "Posta", format: "tall" }}
		/>
	</>
);
