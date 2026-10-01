// TYPE: Functional
// ROLE: Dibujo pleno pseudo-isométrico de la caja DIS-05 en canvas.
// RESPONSIBILITY: Solo pintar una caja (fachada, techo, lateral, sombra, adornos).
// MAIN OPERATION: dibujarCaja (fachada+techo+lateral+sombra+adornos por LOD/estado).

import {
	FACHADA,
	FOTO_MARCO,
	LATERAL,
	PARCELA,
	CALLE,
	SOMBRA,
	TECHO,
	alfaEstado,
	datoVisible,
	lodDe,
	minisPostas,
	puedeFoto,
	recortarAtributo,
	recortarNombre,
	textoLegible,
	zonasVisibles,
	type DatoCaja,
	type EstadoCaja
} from '$lib/features/world/caja';
import { DETALLE, THEME } from '$lib/design-system/tokens';
import { TINTA_BASE } from '$lib/features/postas/papel';

export interface CajaDibujo extends DatoCaja {
	nombre?: string | null;
	foto_url?: string | null;
	atributos?: Array<{ clave: string; valor: string }>;
	miUsername?: string | null;
}

const PRIVADA_BASE = DETALLE.plataClaro;

/** Propósito: oscurecer un hex en fracción 0–1. Decide tono de techo/lateral. Falla si: hex inválido → devuelve base. */
export function oscurecer(hex: string, f: number): string {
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

export interface CajaOpts {
	estado: EstadoCaja;
	zoom: number;
	hover: boolean;
	seleccionada: boolean;
	coincideBusca: boolean;
	tiempoMs: number;
	foto: HTMLImageElement | null;
	/** Lote grande (>150 visibles): salta minis y atributo para sostener 60fps. */
	simple?: boolean;
}

/** Propósito: pintar caja 128×88 + techo paralelogramo + lateral 20 + sombra. Decide LOD y zonas. Falla si: privada expone datos. */
export function dibujarCaja(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	caja: CajaDibujo,
	zoom: number,
	opts: CajaOpts,
	colores: { base: string; borde: string; madera: string }
): void {
	const lod = lodDe(zoom);
	const privada = !!caja.privada || !!caja.baja || !!caja.libre;
	const zonas = zonasVisibles(lod, privada);
	const w = FACHADA.w * zoom;
	const h = FACHADA.h * zoom;
	const th = TECHO.h * zoom;
	const lat = LATERAL.w * zoom;
	void zonas;
	void CALLE;
	ctx.save();
	ctx.globalAlpha = alfaEstado(opts.estado);
	// Sombra: elipse con alfa global (sin shadowBlur, barato para 500 cajas).
	ctx.save();
	ctx.globalAlpha = alfaEstado(opts.estado) * SOMBRA.alfa;
	ctx.fillStyle = THEME.ink900;
	ctx.beginPath();
	ctx.ellipse(x + w / 2 + 8 * zoom, y + h + 4 * zoom, (w / 2 + SOMBRA.largo * zoom) / 1.6, 8 * zoom, 0, 0, Math.PI * 2);
	ctx.fill();
	ctx.restore();
	// Lateral derecho 20px oscurecido 22%.
	ctx.fillStyle = oscurecer(colores.base, LATERAL.oscurecer);
	ctx.fillRect(x + w, y - th + 6 * zoom, lat, h);
	// Fachada.
	ctx.fillStyle = privada ? PRIVADA_BASE : colores.base;
	if (caja.libre) {
		ctx.save();
		ctx.setLineDash([5 * zoom, 4 * zoom]);
		ctx.strokeStyle = colores.borde;
		ctx.lineWidth = Math.max(1, 1.5 * zoom);
		ctx.strokeRect(x, y - th + 6 * zoom, w, h + th - 6 * zoom);
		ctx.restore();
		ctx.restore();
		return;
	}
	ctx.fillRect(x, y, w, h);
	ctx.strokeStyle = opts.seleccionada ? DETALLE.ocre : colores.borde;
	ctx.lineWidth = opts.seleccionada ? 3 : 1.5;
	ctx.strokeRect(x, y, w, h);
	if (opts.seleccionada) {
		ctx.save();
		ctx.globalAlpha = 0.35;
		ctx.strokeStyle = DETALLE.ocre;
		ctx.lineWidth = 6 * zoom;
		ctx.strokeRect(x - 4, y - 4, w + 8, h + 8);
		ctx.restore();
	}
	// Techo: paralelogramo desplazado.
	const dx = 14 * zoom;
	ctx.fillStyle = oscurecer(privada ? PRIVADA_BASE : colores.base, TECHO.oscurecer);
	ctx.beginPath();
	ctx.moveTo(x + dx, y - th);
	ctx.lineTo(x + w + dx, y - th);
	ctx.lineTo(x + w, y);
	ctx.lineTo(x, y);
	ctx.closePath();
	ctx.fill();
	ctx.strokeStyle = colores.borde;
	ctx.lineWidth = 1.2;
	ctx.stroke();
	// Techo señal pulsante si coincide búsqueda.
	if (opts.coincideBusca && lod !== 'techo') {
		const p = 0.5 + 0.5 * Math.sin(opts.tiempoMs / 350);
		ctx.save();
		ctx.globalAlpha = 0.45 + 0.45 * p;
		ctx.fillStyle = THEME.senal;
		ctx.beginPath();
		ctx.arc(x + w / 2, y - th - 8 * zoom, 5 * zoom, 0, Math.PI * 2);
		ctx.fill();
		ctx.restore();
	}
	const vis = datoVisible(caja, { nombre: caja.nombre, foto_url: caja.foto_url, atributos: caja.atributos });
	// Letrero empresa / banderín grupo / VOS.
	ctx.save();
	ctx.textBaseline = 'middle';
	if (caja.tipo === 'grupo') {
		ctx.fillStyle = DETALLE.tierra;
		ctx.fillRect(x - 6 * zoom, y + 8 * zoom, 44 * zoom, 14 * zoom);
		ctx.fillStyle = DETALLE.blanco;
		if (textoLegible(10, zoom)) {
			ctx.font = `bold ${10 * zoom}px sans-serif`;
			ctx.fillText('GRUPO', x - 2 * zoom, y + 15 * zoom);
		}
	} else if ((caja.tipo_cuenta ?? '') === 'empresa') {
		ctx.fillStyle = THEME.ink700;
		ctx.fillRect(x + 8 * zoom, y - 12 * zoom, Math.min(w - 16 * zoom, 90 * zoom), 14 * zoom);
		ctx.fillStyle = THEME.onBrand;
		if (textoLegible(10, zoom) && typeof vis.nombre === 'string' && vis.nombre) {
			ctx.font = `bold ${10 * zoom}px sans-serif`;
			ctx.fillText(recortarNombre(vis.nombre), x + 12 * zoom, y - 5 * zoom);
		}
	}
	if (caja.miUsername && caja.username === caja.miUsername) {
		ctx.fillStyle = DETALLE.ocre;
		ctx.fillRect(x + w - 30 * zoom, y - 12 * zoom, 30 * zoom, 14 * zoom);
		ctx.fillStyle = DETALLE.blanco;
		if (textoLegible(9, zoom)) {
			ctx.font = `bold ${9 * zoom}px sans-serif`;
			ctx.fillText('VOS', x + w - 26 * zoom, y - 5 * zoom);
		}
	}
	ctx.restore();
	// Foto 44×44 marco madera + fallback inicial.
	if (puedeFoto(caja, lod, typeof vis.foto_url === 'string' ? vis.foto_url : null) || (!privada && lod !== 'techo')) {
		const s = FOTO_MARCO * zoom;
		const fx = x + 8 * zoom;
		const fy = y + 12 * zoom;
		ctx.fillStyle = colores.madera;
		ctx.fillRect(fx - 3 * zoom, fy - 3 * zoom, s + 6 * zoom, s + 6 * zoom);
		ctx.fillStyle = THEME.paperRaised;
		ctx.fillRect(fx, fy, s, s);
		if (opts.foto && opts.foto.complete && opts.foto.naturalWidth > 0) {
			const img = opts.foto;
			const sc = Math.max(s / img.naturalWidth, s / img.naturalHeight);
			const dw = img.naturalWidth * sc;
			const dh = img.naturalHeight * sc;
			ctx.save();
			ctx.beginPath();
			ctx.rect(fx, fy, s, s);
			ctx.clip();
			ctx.drawImage(img, fx - (dw - s) / 2, fy - (dh - s) / 2, dw, dh);
			ctx.restore();
		} else if (textoLegible(16, zoom)) {
			ctx.fillStyle = THEME.ink600;
			ctx.font = `bold ${18 * zoom}px sans-serif`;
			ctx.textAlign = 'center';
			ctx.fillText((caja.username || '?')[0].toUpperCase(), fx + s / 2, fy + s / 2 + 1);
			ctx.textAlign = 'left';
		}
		// Punto estado / candado privada: rectángulo con arco, dibujado a mano.
		if (privada) {
			if (textoLegible(12, zoom)) {
				ctx.fillStyle = THEME.ink600;
				const bx = fx + s + 4 * zoom;
				const by = fy + 10 * zoom;
				const w = 10 * zoom;
				const h = 8 * zoom;
				ctx.beginPath();
				ctx.roundRect(bx, by, w, h, 2 * zoom);
				ctx.fill();
				ctx.beginPath();
				ctx.arc(bx + w / 2, by, w / 4, Math.PI, 0);
				ctx.stroke();
			}
		} else {
			ctx.fillStyle = caja.n_postas > 0 ? THEME.brand : THEME.ink300;
			ctx.beginPath();
			ctx.arc(fx + s - 2 * zoom, fy + 2 * zoom, 4 * zoom, 0, Math.PI * 2);
			ctx.fill();
		}
		// Nombre + atributo + @user + minis (solo texto/completa).
		if ((lod === 'texto' || lod === 'completa') && !privada) {
			const tx = fx + s + 8 * zoom;
			if (textoLegible(11, zoom) && typeof vis.nombre === 'string' && vis.nombre) {
				ctx.fillStyle = THEME.ink900;
				ctx.font = `bold ${11 * zoom}px sans-serif`;
				ctx.fillText(recortarNombre(vis.nombre), tx, fy + 8 * zoom);
			}
			const atrs = Array.isArray(vis.atributos) ? vis.atributos : [];
			if (!opts.simple && textoLegible(10, zoom) && atrs.length > 0 && atrs[0]) {
				ctx.fillStyle = THEME.ink700;
				ctx.font = `${10 * zoom}px sans-serif`;
				ctx.fillText(recortarAtributo(String(atrs[0].valor ?? '')), tx, fy + 22 * zoom);
			}
			if (textoLegible(9, zoom)) {
				ctx.fillStyle = THEME.ink600;
				ctx.font = `${9 * zoom}px sans-serif`;
				ctx.fillText('@' + caja.username, tx, fy + 34 * zoom);
			}
			if (lod === 'completa' && !opts.simple) {
				const { minis, resto } = minisPostas(caja.n_postas);
				const tintas = [TINTA_BASE['marfil'], TINTA_BASE['arena'], DETALLE.cintaCruda];
				for (let i = 0; i < minis; i++) {
					ctx.save();
					ctx.translate(x + 14 * zoom + i * 20 * zoom, y + h - 14 * zoom);
					ctx.rotate((i - 1) * 0.12);
					ctx.fillStyle = String(tintas[i % 3]);
					ctx.fillRect(-8 * zoom, -10 * zoom, 16 * zoom, 20 * zoom);
					ctx.strokeStyle = THEME.ink600;
					ctx.lineWidth = 1;
					ctx.strokeRect(-8 * zoom, -10 * zoom, 16 * zoom, 20 * zoom);
					ctx.restore();
				}
				if (resto > 0 && textoLegible(9, zoom)) {
					ctx.fillStyle = THEME.ink700;
					ctx.font = `bold ${9 * zoom}px sans-serif`;
					ctx.fillText('+' + resto, x + 14 * zoom + 3 * 20 * zoom, y + h - 10 * zoom);
				}
			}
		}
	}
	// Puerta que se abre en hover.
	if (!privada && (lod === 'texto' || lod === 'completa')) {
		const pw = 16 * zoom;
		const ph = 26 * zoom;
		const px = x + w - pw - 10 * zoom;
		const py = y + h - ph;
		ctx.fillStyle = DETALLE.ranura;
		ctx.fillRect(px, py, pw, ph);
		const apertura = opts.hover ? pw * 0.75 : 0;
		ctx.fillStyle = THEME.marco;
		ctx.fillRect(px, py, pw - apertura, ph);
	}
	ctx.restore();
}

/** Propósito: esquina mundo→pantalla en grilla ortogonal con calles/avenidas. Falla si: diverge del hit-test. */
export function pantallaCaja(gx: number, gy: number, cam: { x: number; y: number }, zoom: number, w: number, h: number): { x: number; y: number } {
	const paso = (i: number): number => i * (PARCELA + CALLE) + Math.floor(i / 8) * 32;
	return { x: (paso(gx) - cam.x) * zoom + w / 2, y: (paso(gy) - cam.y) * zoom + h / 2 };
}
