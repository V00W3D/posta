<script lang="ts">
	/**
	 * @component CiudadFondo
	 * @description Ciudad procedural vista desde arriba en canvas 2D: manzanas
	 *              de tamaños variados, avenidas, plaza, diagonal con rotonda
	 *              y lotes de usuarios con casita y nombre. Un solo redraw
	 *              por cambio de plots o de cámara.
	 *
	 * @prop {Parcela[]} parcelas - Terrenos de GET /world/plots.
	 * @prop {boolean} explorable - Sin blur e interactiva (click por hit-test).
	 * @prop {string|null} seleccion - Username filtrado, para resaltar.
	 * @prop {(username: string) => void} onterreno - Click en un terreno.
	 */
	import { MANZANA, PALETA, arboles, enDiagonal, esAvenida, esPlaza, esRio, esRotonda, hash2, manzanaCaja } from '$lib/features/world/ciudad';
	import type { Parcela } from '$lib/features/world/api';

	interface Props {
		parcelas: Parcela[];
		explorable?: boolean;
		seleccion?: string | null;
		onterreno?: (username: string) => void;
	}

	let { parcelas, explorable = false, seleccion = null, onterreno }: Props = $props();

	let lienzo: HTMLCanvasElement | undefined = $state();
	// Propósito: cámara simple sobre el plano; decide qué ventana visible se dibuja.
	// Qué falla si: queda desfasada del hit-test y el click abre otro terreno.
	// Efecto: pan con arrastre en explorable, centrada al inicio.
	let cam = $state({ x: 0, y: 0 });
	let cajas: { x: number; y: number; w: number; h: number; username: string }[] = [];

	const ESCALA = 1;
	const LOTE_W = 44;
	const LOTE_H = 36;

	function mundoDeParcela(p: Parcela): { x: number; y: number } {
		// Cada plot cae dentro de una manzana determinista por sus coords.
		const mx = p.plot.x;
		const my = p.plot.y;
		const baseX = mx * MANZANA + (esAvenida(mx) ? 8 : 0);
		const baseY = my * MANZANA + (esAvenida(my) ? 8 : 0);
		const c = manzanaCaja(mx, my);
		const f = hash2(mx * 2 + 1, my * 2 + 1);
		return { x: baseX + c.dx + f * Math.max(8, c.w - LOTE_W - 16), y: baseY + c.dy + 14 };
	}

	function dibujar() {
		const cv = lienzo;
		if (!cv) return;
		const dpr = Math.min(2, window.devicePixelRatio || 1);
		const rect = cv.getBoundingClientRect();
		const W = Math.max(300, rect.width);
		const H = Math.max(240, rect.height);
		cv.width = Math.round(W * dpr);
		cv.height = Math.round(H * dpr);
		const ctx = cv.getContext('2d');
		if (!ctx) return;
		ctx.scale(dpr, dpr);
		cajas = [];

		// Fondo base
		ctx.fillStyle = PALETA.fondo;
		ctx.fillRect(0, 0, W, H);
		const ox = W / 2 - cam.x;
		const oy = H / 2 - cam.y;

		const mx0 = Math.floor((cam.x - W / 2) / MANZANA) - 1;
		const mx1 = Math.floor((cam.x + W / 2) / MANZANA) + 1;
		const my0 = Math.floor((cam.y - H / 2) / MANZANA) - 1;
		const my1 = Math.floor((cam.y + H / 2) / MANZANA) + 1;

		// Río: banda continua de alto completo detrás de las manzanas
		// (la columna mx === -3, en coordenadas de mundo).
		const rioMx = -3;
		if (rioMx >= mx0 && rioMx <= mx1) {
			const cRio = manzanaCaja(rioMx, 0);
			const rioX = rioMx * MANZANA + ox + cRio.dx;
			ctx.fillStyle = PALETA.rio;
			ctx.fillRect(rioX - 6, 0, cRio.w + 12, H);
		}

		// Calles: primero la grilla completa de la ventana visible
		for (let mx = mx0; mx <= mx1; mx++) {
			for (let my = my0; my <= my1; my++) {
				const x = mx * MANZANA + ox;
				const y = my * MANZANA + oy;
				const c = manzanaCaja(mx, my);
				const bx = x + c.dx;
				const by = y + c.dy;
				// Manzana: blanca con borde funcional; río en su columna; plaza verde
				if (esRio(mx)) {
					ctx.fillStyle = PALETA.rio;
					ctx.fillRect(bx, by, c.w, c.h);
				} else {
					ctx.fillStyle = esPlaza(mx, my) ? PALETA.plaza : PALETA.manzana;
					ctx.fillRect(bx, by, c.w, c.h);
					ctx.strokeStyle = PALETA.bordeManzana;
					ctx.lineWidth = 1;
					ctx.strokeRect(bx + 0.5, by + 0.5, c.w - 1, c.h - 1);
				}
				// Diagonal que rompe la monotonía
				if (enDiagonal(mx, my)) {
					ctx.save();
					ctx.fillStyle = PALETA.diagonal;
					ctx.translate(bx + c.w / 2, by + c.h / 2);
					ctx.rotate(-Math.PI / 5);
					ctx.fillRect(-MANZANA, -11, MANZANA * 2, 22);
					ctx.restore();
				}
				if (esRotonda(mx, my)) {
					ctx.fillStyle = PALETA.diagonal;
					ctx.beginPath();
					ctx.arc(bx + c.w / 2, by + c.h / 2, 26, 0, Math.PI * 2);
					ctx.fill();
					ctx.fillStyle = PALETA.plaza;
					ctx.beginPath();
					ctx.arc(bx + c.w / 2, by + c.h / 2, 14, 0, Math.PI * 2);
					ctx.fill();
				}
				// Árboles dispersos deterministas
				ctx.fillStyle = PALETA.arbol;
				for (const a of arboles(mx, my)) {
					ctx.beginPath();
					ctx.arc(bx + 10 + a.fx * (c.w - 20), by + 10 + a.fy * (c.h - 20), a.r * 0.7, 0, Math.PI * 2);
					ctx.fill();
				}
				// Avenidas: franjas más claras en bordes cada N
				if (esAvenida(mx)) {
					ctx.fillStyle = PALETA.avenida;
					ctx.fillRect(x - 8, y, 10, MANZANA);
				}
				if (esAvenida(my)) {
					ctx.fillStyle = PALETA.avenida;
					ctx.fillRect(x, y - 8, MANZANA, 10);
				}
			}
		}

		// Lotes decorativos chicos (fondo procedural infinito aparente)
		for (let mx = mx0; mx <= mx1; mx++) {
			for (let my = my0; my <= my1; my++) {
				if (esPlaza(mx, my)) continue;
				const c = manzanaCaja(mx, my);
				const bx = mx * MANZANA + ox + c.dx;
				const by = my * MANZANA + oy + c.dy;
				const n = 2 + Math.floor(hash2(mx * 3, my * 3) * 3);
				for (let i = 0; i < n; i++) {
					const fx = hash2(mx * 7 + i * 13, my * 7 + i);
					const fy = hash2(mx + i, my * 11 + i * 5);
					ctx.fillStyle = PALETA.loteFondo;
					ctx.fillRect(bx + 8 + fx * (c.w - 40), by + 8 + fy * (c.h - 36), 24, 18);
				}
			}
		}

		// Plots reales: lote blanco con borde birome y nombre del dueño
		for (const p of parcelas.slice(0, 400)) {
			const m = mundoDeParcela(p);
			const sx = m.x + ox;
			const sy = m.y + oy;
			if (sx < -80 || sy < -60 || sx > W + 80 || sy > H + 60) continue;
			const sel = seleccion === p.username;
			cajas.push({ x: sx, y: sy, w: LOTE_W + 28, h: LOTE_H + 22, username: p.username });
			// Lote
			ctx.fillStyle = sel ? '#fff3c4' : PALETA.pared;
			ctx.strokeStyle = sel ? '#14243d' : PALETA.bordePlot;
			ctx.lineWidth = sel ? 2.5 : 1.5;
			ctx.beginPath();
			ctx.rect(sx, sy, LOTE_W + 28, LOTE_H + 22);
			ctx.fill();
			ctx.stroke();
			// Casita: cuerpo blanco + techo gris pizarra (nada terracota)
			ctx.fillStyle = '#ffffff';
			ctx.fillRect(sx + 8, sy + 14, 26, 18);
			ctx.strokeStyle = '#5b6b7d';
			ctx.lineWidth = 1;
			ctx.strokeRect(sx + 8, sy + 14, 26, 18);
			ctx.fillStyle = PALETA.techo;
			ctx.beginPath();
			ctx.moveTo(sx + 5, sy + 15);
			ctx.lineTo(sx + 21, sy + 3);
			ctx.lineTo(sx + 37, sy + 15);
			ctx.closePath();
			ctx.fill();
			// Nombre del dueño en tinta de plano
			ctx.fillStyle = '#14243d';
			ctx.font = '600 10px system-ui, sans-serif';
			ctx.fillText(p.username.slice(0, 14), sx + 4, sy + LOTE_H + 16, LOTE_W + 20);
		}
	}

	$effect(() => {
		// Suscribe runes para un solo redraw por cambio.
		void parcelas;
		void seleccion;
		void cam.x;
		void cam.y;
		void explorable;
		requestAnimationFrame(dibujar);
	});

	function alClick(e: MouseEvent) {
		if (!explorable || !lienzo) return;
		const r = lienzo.getBoundingClientRect();
		const px = e.clientX - r.left;
		const py = e.clientY - r.top;
		for (let i = cajas.length - 1; i >= 0; i--) {
			const c = cajas[i];
			if (px >= c.x && px <= c.x + c.w && py >= c.y && py <= c.y + c.h) {
				onterreno?.(c.username);
				return;
			}
		}
	}

	// Arrastre para mover la cámara en modo explorable
	let arrastrando = false;
	let ultimo = { x: 0, y: 0 };
	function alDown(e: PointerEvent) {
		if (!explorable) return;
		arrastrando = true;
		ultimo = { x: e.clientX, y: e.clientY };
		(lienzo as HTMLCanvasElement).setPointerCapture(e.pointerId);
	}
	function alMove(e: PointerEvent) {
		if (!arrastrando || !explorable) return;
		cam = { x: cam.x - (e.clientX - ultimo.x), y: cam.y - (e.clientY - ultimo.y) };
		ultimo = { x: e.clientX, y: e.clientY };
	}
	function alUp() {
		arrastrando = false;
	}
</script>

<div
	class="ciudad-fondo h-full w-full overflow-hidden {explorable
		? ''
		: 'pointer-events-none blur-[1.5px] brightness-[1.02] saturate-[0.6]'}"
	aria-hidden={explorable ? undefined : 'true'}
>
	<canvas
		bind:this={lienzo}
		class="block h-full w-full {explorable ? 'cursor-grab active:cursor-grabbing' : ''}"
		onclick={alClick}
		onpointerdown={alDown}
		onpointermove={alMove}
		onpointerup={alUp}
		aria-label={explorable ? 'Ciudad explorable: arrastrá para moverte, clic en un lote para filtrar' : 'Fondo decorativo de la ciudad'}
	></canvas>
	{#if parcelas.length === 0}
		<p class="pointer-events-none absolute inset-x-0 top-6 text-center text-caption font-semibold text-ink-700">
			La ciudad recién se está trazando: los terrenos aparecen solos al registrarse.
		</p>
	{/if}
</div>

<style>
	.ciudad-fondo {
		position: relative;
		background: var(--color-paper);
	}
</style>
