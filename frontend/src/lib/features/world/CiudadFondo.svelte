<script lang="ts">
	/**
	 * @component CiudadFondo
	 * @description Ciudad isométrica en canvas 2D con proyección 2:1 hecha a
	 *              mano: manzanas como prismas de 3 caras, calles a nivel 0,
	 *              avenida + diagonal + rotonda, plaza del encuentro con
	 *              cartel (sin pineos: no hay endpoint público de encuentros),
	 *              avenidas nombradas por categoría del catálogo, río en
	 *              banda y lotes con casita 3D y nombre. Un redraw por cambio.
	 *
	 * @prop {Parcela[]} parcelas - Terrenos de GET /world/plots.
	 * @prop {string[]} avenidas - Etiquetas de GET /categorias para nombrar avenidas.
	 * @prop {boolean} explorable - Sin blur e interactiva (click por hit-test).
	 * @prop {string|null} seleccion - Username filtrado, para resaltar.
	 * @prop {{clave:string,valor:string}|null} resalto - Filtro del mapa: los
	 *              que coinciden quedan plenos y al frente, resto atenuado.
	 * @prop {(username: string) => void} onterreno - Click en un terreno.
	 */
	import {
		ISO_TH,
		ISO_TW,
		MANZANA,
		PALETA,
		PLAZA_NOMBRE,
		enDiagonal,
		esAvenida,
		esPlaza,
		esRio,
		esRotonda,
		etiquetaAvenida,
		hash2,
		isoInversa,
		isoProyecta,
		manzanaCaja
	} from '$lib/features/world/ciudad';
	import type { Parcela } from '$lib/features/world/api';
	import { categorias } from '$lib/stores/categorias.svelte';
	import { onMount } from 'svelte';

	interface Props {
		parcelas: Parcela[];
		avenidas?: string[];
		explorable?: boolean;
		seleccion?: string | null;
		resalto?: { clave: string; valor: string } | null;
		onterreno?: (username: string) => void;
	}

	let { parcelas, avenidas = [], explorable = false, seleccion = null, resalto = null, onterreno }: Props = $props();

	let lienzo: HTMLCanvasElement | undefined = $state();
	// Propósito: cámara en px de mundo iso; decide la ventana visible.
	// Qué falla si: se desfasa del hit-test y el click abre otro terreno.
	// Efecto: pan con arrastre en explorable, centrada al inicio.
	let cam = $state({ x: 0, y: 0 });
	let cajas: { x: number; y: number; w: number; h: number; username: string }[] = [];

	const ALTURA_MANZANA = 0.55;
	const LOTE_W = 0.3;
	const LOTE_D = 0.24;

	function mundoDeParcela(p: Parcela): { x: number; y: number } {
		// Cada plot cae dentro de su manzana, en unidades de manzana.
		const mx = p.plot.x;
		const my = p.plot.y;
		const c = manzanaCaja(mx, my);
		const f = hash2(mx * 2 + 1, my * 2 + 1);
		const g = hash2(my * 2 + 3, mx * 2 + 5);
		const fx = c.dx / MANZANA + f * Math.max(0.05, c.w / MANZANA - LOTE_W - 0.1);
		const fy = c.dy / MANZANA + g * Math.max(0.05, c.h / MANZANA - LOTE_D - 0.1);
		return { x: mx + fx, y: my + fy };
	}

	function rombo(
		ctx: CanvasRenderingContext2D,
		cx: number,
		cy: number,
		hw: number,
		hd: number,
		color: string,
		borde?: string
	) {
		ctx.fillStyle = color;
		ctx.beginPath();
		ctx.moveTo(cx, cy - hd);
		ctx.lineTo(cx + hw, cy);
		ctx.lineTo(cx, cy + hd);
		ctx.lineTo(cx - hw, cy);
		ctx.closePath();
		ctx.fill();
		if (borde) {
			ctx.strokeStyle = borde;
			ctx.lineWidth = 1.5;
			ctx.stroke();
		}
	}

	function prisma(
		ctx: CanvasRenderingContext2D,
		cx: number,
		cy: number,
		hw: number,
		hd: number,
		zh: number,
		luz: string,
		media: string,
		sombra: string
	) {
		// Cara izquierda (media) y derecha (sombra), tapa arriba (luz).
		const yb = cy;
		const yt = cy - zh;
		ctx.fillStyle = media;
		ctx.beginPath();
		ctx.moveTo(cx - hw, yb);
		ctx.lineTo(cx, yb + hd);
		ctx.lineTo(cx, yt + hd);
		ctx.lineTo(cx - hw, yt);
		ctx.closePath();
		ctx.fill();
		ctx.fillStyle = sombra;
		ctx.beginPath();
		ctx.moveTo(cx + hw, yb);
		ctx.lineTo(cx, yb + hd);
		ctx.lineTo(cx, yt + hd);
		ctx.lineTo(cx + hw, yt);
		ctx.closePath();
		ctx.fill();
		rombo(ctx, cx, yt, hw, hd, luz);
	}

	// Propósito: cartel legible con fondo tinta y texto papel; si el texto
	// excede el ancho se recorta en canvas. Falla si: queda ilegible.
	function cartel(ctx: CanvasRenderingContext2D, x: number, y: number, texto: string) {
		ctx.font = '700 11px system-ui, sans-serif';
		const w = Math.min(190, ctx.measureText(texto).width + 16);
		ctx.fillStyle = PALETA.tinta;
		ctx.beginPath();
		ctx.roundRect(x - w / 2, y - 11, w, 20, 4);
		ctx.fill();
		ctx.fillStyle = '#faf5e9';
		ctx.textAlign = 'center';
		ctx.fillText(texto.slice(0, 28), x, y + 3, w - 8);
		ctx.textAlign = 'left';
	}

	// Propósito: con filtro del mapa, los que coinciden se dibujan plenos y
	// al frente (reagrupo visual cliente); el resto atenuado. Sin filtro
	// todo pleno. Efecto: el continente de coincidencias se lee junto.
	function coincide(pl: Parcela): boolean {
		if (!resalto) return false;
		return (pl.atributos ?? []).some((a) => a.clave === resalto.clave && a.valor === resalto.valor);
	}

	// Propósito: un cartel por avenida vertical visible; la etiqueta sale del
	// catálogo (una avenida por categoría, cíclica). Efecto: la calle nombra
	// la temática de los terrenos que atraviesa.
	function cartelesAvenida(
		ctx: CanvasRenderingContext2D,
		proy: (wx: number, wy: number, wz?: number) => { x: number; y: number },
		W: number,
		H: number
	) {
		const vistos = new Set<number>();
		for (let mx = Math.floor(cam.x) - 8; mx <= Math.ceil(cam.x) + 8; mx++) {
			if (!esAvenida(mx) || vistos.has(mx)) continue;
			vistos.add(mx);
			const p = proy(mx + 0.5, cam.y - 1.5);
			if (p.x < -120 || p.x > W + 120 || p.y < -40 || p.y > H + 40) continue;
			cartel(ctx, p.x, p.y, etiquetaAvenida(mx, avenidas));
		}
	}
	function dibujar() {
		const cv = lienzo;
		if (!cv) return;
		const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
		void reduce; // Sin animación idle: el fondo es estático en ambos casos.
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

		ctx.fillStyle = PALETA.fondo;
		ctx.fillRect(0, 0, W, H);
		const ox = W / 2 - (cam.x - cam.y) * (ISO_TW / 2);
		const oy = H / 2 - (cam.x + cam.y) * (ISO_TH / 2) + 60;

		// Alcance visible por inversa iso en las 4 esquinas (culling).
		const esquinas = [
			isoInversa(-ox, -oy - 200),
			isoInversa(W - ox, -oy - 200),
			isoInversa(-ox, H - oy + 100),
			isoInversa(W - ox, H - oy + 100)
		];
		const xs = esquinas.map((e) => e.x);
		const ys = esquinas.map((e) => e.y);
		const mx0 = Math.floor(Math.min(...xs)) - 1;
		const mx1 = Math.ceil(Math.max(...xs)) + 1;
		const my0 = Math.floor(Math.min(...ys)) - 1;
		const my1 = Math.ceil(Math.max(...ys)) + 1;

		const proy = (wx: number, wy: number, wz = 0) => {
			const p = isoProyecta(wx - cam.x, wy - cam.y);
			return { x: p.x + W / 2, y: p.y + H / 2 + 60 };
		};

		// Río en banda (columna mx === -3) a nivel 0.
		for (let my = my0; my <= my1; my++) {
			const a = proy(-3.55, my);
			const b = proy(-2.45, my);
			const c = proy(-2.45, my + 1);
			const d = proy(-3.55, my + 1);
			ctx.fillStyle = PALETA.rio;
			ctx.beginPath();
			ctx.moveTo(a.x, a.y);
			ctx.lineTo(b.x, b.y);
			ctx.lineTo(c.x, c.y);
			ctx.lineTo(d.x, d.y);
			ctx.closePath();
			ctx.fill();
		}

		// Manzanas ordenadas de atrás hacia adelante (pintor).
		const celdas: { mx: number; my: number }[] = [];
		for (let mx = mx0; mx <= mx1; mx++)
			for (let my = my0; my <= my1; my++) celdas.push({ mx, my });
		celdas.sort((a, b) => a.mx + a.my - (b.mx + b.my));

		for (const { mx, my } of celdas) {
			if (esRio(mx)) continue;
			const c = manzanaCaja(mx, my);
			const fw = c.w / MANZANA;
			const fd = c.h / MANZANA;
			const fx = mx + c.dx / MANZANA + fw / 2;
			const fy = my + c.dy / MANZANA + fd / 2;
			const p = proy(fx, fy);
			const hw = ((fw + fd) / 2) * (ISO_TW / 2);
			const hd = ((fw + fd) / 2) * (ISO_TH / 2);
			if (p.x < -160 || p.x > W + 160 || p.y < -160 || p.y > H + 160) continue;
			const zh = (esAvenida(mx) || esAvenida(my) ? 0.3 : ALTURA_MANZANA) * 12;
			const esP = esPlaza(mx, my);
			if (enDiagonal(mx, my)) {
				// Diagonal como cinta señal a nivel 0 antes del prisma.
				const a = proy(mx - 0.4, my + 1.4);
				const b = proy(mx + 1.4, my - 0.4);
				ctx.strokeStyle = PALETA.diagonal;
				ctx.lineWidth = 12;
				ctx.beginPath();
				ctx.moveTo(a.x, a.y);
				ctx.lineTo(b.x, b.y);
				ctx.stroke();
			}
			prisma(
				ctx,
				p.x,
				p.y,
				hw,
				hd,
				zh,
				esP ? PALETA.plazaLuz : PALETA.manzanaLuz,
				esP ? PALETA.plaza : PALETA.manzanaMedia,
				esP ? PALETA.plazaSombra : PALETA.manzanaSombra
			);
			ctx.strokeStyle = PALETA.bordeManzana;
			ctx.lineWidth = 1.5;
			ctx.beginPath();
			ctx.moveTo(p.x, p.y - zh - hd);
			ctx.lineTo(p.x + hw, p.y - zh);
			ctx.lineTo(p.x, p.y - zh + hd);
			ctx.lineTo(p.x - hw, p.y - zh);
			ctx.closePath();
			ctx.stroke();
			if (esRotonda(mx, my)) {
				rombo(ctx, p.x, p.y - zh - 4, 26, 13, PALETA.diagonal);
				rombo(ctx, p.x, p.y - zh - 6, 13, 6.5, PALETA.plaza);
			}
			// Sin árboles: la ciudad se lee por manzanas, avenidas y plaza.
			if (esP) {
				// Propósito: la plaza es el lugar de encuentros; sin endpoint
				// público que liste encuentros, el cartel queda fijo y honesto.
				cartel(ctx, p.x, p.y - zh - hd - 14, PLAZA_NOMBRE);
			}
		}

		// Carteles de avenida: una por categoría del catálogo, sobre el eje.
		cartelesAvenida(ctx, proy, W, H);

		// Lotes de usuarios: casita 3D (prisma + techo a dos aguas) y nombre.
		// Re-layout cliente: sin mover nada en DB, los que coinciden con el
		// filtro se dibujan al final (encima) y plenos; el resto atenuado.
		const orden = [...parcelas].slice(0, 400).sort((a, b) => {
			if (resalto) return Number(coincide(a)) - Number(coincide(b)) || a.plot.x + a.plot.y - (b.plot.x + b.plot.y);
			return a.plot.x + a.plot.y - (b.plot.x + b.plot.y);
		});
		for (const pl of orden) {
			const m = mundoDeParcela(pl);
			const p = proy(m.x + LOTE_W / 2, m.y + LOTE_D / 2, ALTURA_MANZANA);
			if (p.x < -100 || p.x > W + 100 || p.y < -100 || p.y > H + 100) continue;
			const sel = seleccion === pl.username;
			const ok = resalto ? coincide(pl) : true;
			ctx.save();
			if (resalto && !ok) ctx.globalAlpha = 0.35;
			const hw = LOTE_W * (ISO_TW / 2);
			const hd = LOTE_D * (ISO_TH / 2);
			cajas.push({ x: p.x - hw - 24, y: p.y - 44, w: hw * 2 + 48, h: 62, username: pl.username });
			// Base del lote.
			rombo(ctx, p.x, p.y, hw + 7, hd + 3.5, sel || (resalto && ok) ? PALETA.diagonal : PALETA.loteFondo);
			// Cuerpo de la casita.
			prisma(ctx, p.x, p.y - 2, hw, hd, 14, PALETA.pared, PALETA.paredSombra, PALETA.bordeManzana);
			// Techo a dos aguas terracota suave: dos faldones.
			const yt = p.y - 2 - 14;
			ctx.fillStyle = PALETA.techo;
			ctx.beginPath();
			ctx.moveTo(p.x - hw, yt);
			ctx.lineTo(p.x, yt - 12);
			ctx.lineTo(p.x, yt + hd);
			ctx.lineTo(p.x - hw, yt + hd);
			ctx.closePath();
			ctx.fill();
			ctx.fillStyle = PALETA.techoSombra;
			ctx.beginPath();
			ctx.moveTo(p.x + hw, yt);
			ctx.lineTo(p.x, yt - 12);
			ctx.lineTo(p.x, yt + hd);
			ctx.lineTo(p.x + hw, yt + hd);
			ctx.closePath();
			ctx.fill();
			ctx.fillStyle = PALETA.tinta;
		ctx.strokeStyle = 'rgba(250,245,233,0.9)';
		ctx.lineWidth = 3;
			ctx.font = '700 12px system-ui, sans-serif';
			ctx.textAlign = 'center';
			ctx.strokeText(pl.username.slice(0, 14), p.x, p.y + 14, 84);
		ctx.fillText(pl.username.slice(0, 14), p.x, p.y + 14, 84);
			ctx.textAlign = 'left';
			ctx.restore();
		}
	}

	$effect(() => {
		// Suscribe runes para un solo redraw por cambio.
		void parcelas;
		void avenidas;
		void seleccion;
		void resalto;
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
		// Hit-test en terreno: inversa iso a mundo y caja más cercana.
		const wx = isoInversa(px - r.width / 2 + (cam.x - cam.y) * (ISO_TW / 2), py - r.height / 2 - 60 + ((cam.x + cam.y) * ISO_TH) / 2);
		void wx;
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
		// El arrastre en pantalla se invierte a mundo con la inversa iso.
		const dx = e.clientX - ultimo.x;
		const dy = e.clientY - ultimo.y;
		const d = isoInversa(dx, dy);
		cam = { x: cam.x - d.x, y: cam.y - d.y };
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
	@media (prefers-reduced-motion: reduce) {
		.ciudad-fondo canvas {
			animation: none !important;
		}
	}
</style>
