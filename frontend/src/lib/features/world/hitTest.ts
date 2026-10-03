// TYPE: Functional
// ROLE: Hit-test del canvas iso (pantalla → username).
// RESPONSIBILITY: Solo decidir qué caja ocupa un punto de pantalla.
// MAIN OPERATION: golpear (primera caja de arriba hacia abajo que contiene el punto).

/** Caja de pantalla registrada al dibujar. */
export type CajaPantalla = {
	x: number;
	y: number;
	w: number;
	h: number;
	username: string;
}

/** Propósito: click en terreno = la caja superior bajo el punto. Qué falla si: abre otro terreno. Efecto: username o null. */
export const golpear = (cajas: CajaPantalla[], px: number, py: number): string | null => {
	for (let i = cajas.length - 1; i >= 0; i--) {
		const c = cajas[i];
		if (px >= c.x && px <= c.x + c.w && py >= c.y && py <= c.y + c.h) return c.username;
	}
	return null;
}
