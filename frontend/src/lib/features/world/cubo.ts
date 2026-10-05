// TYPE: Functional
// ROLE: Tintas del cubo de cuenta compartidas (vista previa de registro)
// RESPONSIBILITY: Solo decidir la tinta base y sus tres caras por tipo de cuenta
// MAIN OPERATION: tintaCubo + carasCubo (una decisión de color)

import { THEME } from '$lib/design-system/tokens';

/** Datos mínimos para tinta (tipo de cuenta o grupo). */
export type DatoCubo = {
	username: string;
	tipo?: string | null;
	tipo_cuenta?: string | null;
	n_posts: number;
	privada?: boolean;
	baja?: boolean;
	libre?: boolean;
	nombre?: string | null;
	foto_url?: string | null;
}

/** Propósito: tinta base por tipo DIS-01. Decide el color del cubo. Falla si: privada muestra tinta de tipo. */
export const tintaCubo = (box: DatoCubo): string => {
	if (box.privada || box.baja || box.libre) return THEME.cubePrivate[0]!;
	if (box.tipo === 'grupo') return THEME.cubeGroup[0]!;
	if ((box.tipo_cuenta ?? '') === 'empresa') return THEME.cubeBusiness[0]!;
	return THEME.cubePerson[0]!;
}

/** Propósito: oscurecer un hex en fracción 0–1. Decide tonos de caras. Falla si: hex inválido → devuelve base. */
export const oscurecer = (hex: string, f: number): string => {
	const gato = String.fromCharCode(35);
	const m = new RegExp(`^${gato}([0-9a-f]{6})$`, 'i').exec(hex.trim());
	if (!m || !m[1]) return hex;
	const n = parseInt(m[1], 16);
	const r = Math.round(((n >> 16) & 255) * (1 - f));
	const g = Math.round(((n >> 8) & 255) * (1 - f));
	const b = Math.round((n & 255) * (1 - f));
	const fuera = (v: number): string => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0');
	return `${gato}${fuera(r)}${fuera(g)}${fuera(b)}`;
}

/** Propósito: tres tonos de la misma tinta (tapa luz, izquierda media, derecha sombra). Falla si: inventa un tono fuera de la tinta. */
export const carasCubo = (base: string): { tapa: string; izquierda: string; derecha: string } => {
	// Triples exactos de DIS-01; si la base no es una tapa conocida se deriva.
	const triples = [THEME.cubePerson, THEME.cubeBusiness, THEME.cubeGroup, THEME.cubePrivate] as const;
	for (const t of triples) {
		if (t[0].toLowerCase() === base.toLowerCase()) return { tapa: t[0], izquierda: t[1], derecha: t[2] };
	}
	return { tapa: base, izquierda: oscurecer(base, 0.12), derecha: oscurecer(base, 0.22) };
}
