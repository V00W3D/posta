// TYPE: Functional
// ROLE: Prisma isométrico del mapa DIS-16 (tinta, caras, elevación, selección)
// RESPONSIBILITY: Solo decidir y pintar el cubo de una cuenta o grupo.
// MAIN OPERATION: dibujarCubo (tapa+izquierda+derecha con tinta por tipo y elevación).

import { DETALLE, THEME } from '$lib/design-system/tokens';
import { TINTA_BASE } from '$lib/features/posts/note-palette';

/** Elevación máxima por hover o selección; opacidad de no coincidentes; topes de lote. */
export const ELEV_MAX = 35;
export const OPACIDAD_NO_COINCIDE = 0.35;
export const MAX_CUBOS = 500;
/** Cantidad de cubos a partir de la cual se usa dibujo simplificado. */
export const UMBRAL_SIMPLE = 150;

/** Clase de cubo iso: cuenta persona/empresa, grupo o parcela privada. */
export type TipoCubo = 'persona' | 'empresa' | 'grupo' | 'privada';

/** Datos mínimos de un cubo para tinta, elevación y etiqueta. */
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

/** Propósito: tinta base por tipo DIS-16. Decide el color del cubo. Falla si: privada muestra tinta de tipo. */
export const tintaCubo = (box: DatoCubo): string => {
	if (box.privada || box.baja || box.libre) return DETALLE.plataClaro;
	if (box.tipo === 'grupo') return String(TINTA_BASE['arena']);
	if ((box.tipo_cuenta ?? '') === 'empresa') return THEME.brandSoft;
	return String(TINTA_BASE['marfil']);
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
	return { tapa: base, izquierda: oscurecer(base, 0.12), derecha: oscurecer(base, 0.22) };
}

/** Propósito: altura meta del cubo. Hover o selección levantan 35 px; si no, 0. */
export const metaElev = (cubo: { hover: boolean; seleccionado: boolean }): number => {
	return cubo.hover || cubo.seleccionado ? ELEV_MAX : 0;
}

/** Propósito: paso de animación suave 200 ms ease-out. Con movimiento reducido salta directo a la meta. */
export const pasoElev = (desde: number, meta: number, t: number, reducido: boolean): number => {
	if (reducido) return meta;
	const k = Math.min(1, Math.max(0, t));
	const ease = 1 - Math.pow(1 - k, 3);
	return desde + (meta - desde) * ease;
}

/** Propósito: seleccionar deja un solo cubo levantado; tocar el mismo lo suelta. */
export const seleccionarCubo = (anterior: string | null, clic: string | null): string | null => {
	if (!clic) return null;
	return anterior === clic ? null : clic;
}

/** Propósito: con búsqueda activa los que no coinciden bajan al 35 % de opacidad. */
export const opacidadCubo = (buscaActiva: boolean, coincide: boolean): number => {
	return buscaActiva && !coincide ? OPACIDAD_NO_COINCIDE : 1;
}

/** Propósito: qué dato puede ver canvas/DOM. Privada/baja/libre nunca exponen nombre, foto ni atributos. */
export const datoCuboVisible = <T extends { foto_url?: unknown; nombre?: unknown; atributos?: unknown; bio?: unknown }>(
	box: DatoCubo,
	dato: T
): T | Record<string, never> => {
	if (box.privada || box.baja || box.libre) return {};
	return dato;
}

/** Propósito: etiqueta accesible sin filtrar datos privados. */
export const labelCubo = (box: DatoCubo): string => {
	if (box.libre) return 'Solar libre';
	if (box.baja) return 'Cubo dado de baja';
	if (box.privada) return 'Cubo privado';
	const type = box.tipo === 'grupo' ? 'grupo' : box.tipo_cuenta === 'empresa' ? 'empresa' : 'persona';
	return `Cubo de @${box.username}, ${type}, con ${box.n_posts} postas`;
}

/** Vértices del prisma iso: tapa rombo y dos caras laterales. */
export type VerticesCubo = {
	tapa: Array<{ x: number; y: number }>;
	izquierda: Array<{ x: number; y: number }>;
	derecha: Array<{ x: number; y: number }>;
}

/** Propósito: vértices del prisma iso (tapa rombo + dos caras). La elevación sube la tapa. Falla si: tapa y caras no comparten borde. */
export const verticesCubo = (cx: number, cyBase: number, hw: number, hd: number, altura: number, elev = 0): VerticesCubo => {
	const yt = cyBase - altura - elev;
	const tapa = [
		{ x: cx, y: yt - hd },
		{ x: cx + hw, y: yt },
		{ x: cx, y: yt + hd },
		{ x: cx - hw, y: yt }
	];
	const izquierda = [
		{ x: cx - hw, y: yt },
		{ x: cx, y: yt + hd },
		{ x: cx, y: cyBase + hd - elev },
		{ x: cx - hw, y: cyBase - elev }
	];
	const derecha = [
		{ x: cx + hw, y: yt },
		{ x: cx, y: yt + hd },
		{ x: cx, y: cyBase + hd - elev },
		{ x: cx + hw, y: cyBase - elev }
	];
	return { tapa, izquierda, derecha };
}

/** Propósito: área de clic del cubo. Incluye la elevación arriba. */
export const areaClicCubo = (cx: number, cyBase: number, hw: number, hd: number, altura: number, elev = 0): { x: number; y: number; w: number; h: number } => {
	return { x: cx - hw - 8, y: cyBase - altura - hd - elev - 8, w: hw * 2 + 16, h: altura + hd * 2 + 16 + elev };
}

const trazar = (ctx: CanvasRenderingContext2D, pts: Array<{ x: number; y: number }>): void => {
	ctx.beginPath();
	pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
	ctx.closePath();
}

/** Opciones de dibujo del cubo iso (altura, elevación, selección, foto y zoom). */
export type CuboDibujoOpts = {
	altura: number;
	elev: number;
	seleccionado: boolean;
	opacidad: number;
	photo: HTMLImageElement | null;
	zoom: number;
	simple?: boolean;
}

/** Propósito: pintar el cubo iso con sus tres caras, foto o inicial en la tapa y contorno brand si está seleccionado. Decide tonos y tapa. Falla si: privada expone datos. */
export const dibujarCubo = (
	ctx: CanvasRenderingContext2D,
	cx: number,
	cyBase: number,
	hw: number,
	hd: number,
	box: DatoCubo,
	opts: CuboDibujoOpts
): void => {
	const base = tintaCubo(box);
	const caras = carasCubo(base);
	const is_private = !!box.privada || !!box.baja || !!box.libre;
	const v = verticesCubo(cx, cyBase, hw, hd, opts.altura, opts.elev);
	ctx.save();
	ctx.globalAlpha = opts.opacidad;
	ctx.fillStyle = caras.izquierda;
	trazar(ctx, v.izquierda);
	ctx.fill();
	ctx.fillStyle = caras.derecha;
	trazar(ctx, v.derecha);
	ctx.fill();
	if (box.libre) {
		ctx.save();
		ctx.setLineDash([5 * opts.zoom, 4 * opts.zoom]);
		ctx.strokeStyle = THEME.ink600;
		ctx.lineWidth = Math.max(1, 1.5 * opts.zoom);
		trazar(ctx, v.tapa);
		ctx.stroke();
		ctx.restore();
		ctx.restore();
		return;
	}
	ctx.fillStyle = caras.tapa;
	trazar(ctx, v.tapa);
	ctx.fill();
	ctx.strokeStyle = opts.seleccionado ? THEME.brand : THEME.ink600;
	ctx.lineWidth = opts.seleccionado ? 2 : 1.5;
	trazar(ctx, v.tapa);
	ctx.stroke();
	const vis = datoCuboVisible(box, { nombre: box.nombre, foto_url: box.foto_url });
	const photoOk = !is_private && opts.photo && opts.photo.complete && opts.photo.naturalWidth > 0;
	const noPhoto = !is_private && (!opts.photo || !photoOk);
	if (photoOk || noPhoto) {
		ctx.save();
		trazar(ctx, v.tapa);
		ctx.clip();
		if (photoOk && opts.photo) {
			const img = opts.photo;
			const bw = hw * 2;
			const bh = hd * 2;
			const s = Math.max(bw / img.naturalWidth, bh / img.naturalHeight);
			ctx.drawImage(img, cx - (img.naturalWidth * s) / 2, cyBase - opts.altura - opts.elev - (img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
		} else if (!opts.simple && typeof vis.nombre !== 'string') {
			ctx.fillStyle = THEME.ink600;
			const px = Math.max(9, 11 * opts.zoom);
			ctx.font = `bold ${px}px sans-serif`;
			ctx.textAlign = 'center';
			ctx.textBaseline = 'middle';
			ctx.fillText((box.username || '?')[0]!.toUpperCase(), cx, cyBase - opts.altura - opts.elev);
			ctx.textAlign = 'left';
		} else if (!opts.simple && typeof vis.nombre === 'string' && vis.nombre) {
			ctx.fillStyle = THEME.ink600;
			const px = Math.max(9, 11 * opts.zoom);
			ctx.font = `bold ${px}px sans-serif`;
			ctx.textAlign = 'center';
			ctx.textBaseline = 'middle';
			ctx.fillText(String(vis.nombre).trim().slice(0, 1).toUpperCase(), cx, cyBase - opts.altura - opts.elev);
			ctx.textAlign = 'left';
		}
		ctx.restore();
	}
	ctx.restore();
}
