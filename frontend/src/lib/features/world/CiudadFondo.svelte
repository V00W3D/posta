<script lang="ts">
	/**
	 * @component CiudadFondo
	 * @description Ciudad isométrica en canvas 2D con proyección 2:1 hecha a
	 *              mano: manzanas como prismas de 3 caras y lotes ocupados
	 *              delineados. Un redraw por cambio.
	 *
	 * @prop {Parcela[]} parcelas - Terrenos de GET /world/plots.
	 * @prop {boolean} explorable - Sin blur e interactiva (click por hit-test).
	 * @prop {boolean} deriva - Deriva ambiente infinita (feed: cámara sola en
	 *              diagonal con wrap por período, sin interacción, pausada si
	 *              no se ve, fija con reduced-motion).
	 * @prop {string|null} seleccion - Username filtrado, para resaltar.
	 * @prop {{clave:string,valor:string}|null} resalto - Filtro del mapa: los
	 *              que coinciden quedan plenos y al frente, resto atenuado.
	 * @prop {(username: string) => void} onterreno - Click en un terreno.
	 * @prop {() => void} onvacio - Click en vacío (cierra la card sin bloquear nada).
	 * @prop {(username: string) => void} onvisitar - Click derecho en un terreno: visitar la casa del user.
	 */
	import {
		ISO_TH,
		ISO_TW,
		MANZANA,
		PALETA,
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
		/** Deriva ambiente infinita: la cámara avanza sola en diagonal y
		 *  envuelve por período de grilla; sin interacción; se pausa si no
		 *  se ve o con reduced-motion (fondo fijo). */
		deriva?: boolean;
		seleccion?: string | null;
		resalto?: { clave: string; valor: string } | null;
		onterreno?: (username: string) => void;
		onvacio?: () => void;
		onvisitar?: (username: string) => void;
	}

	let {
		parcelas,
		explorable = false,
		deriva = false,
		seleccion = null,
		resalto = null,
		onterreno,
		onvacio,
		onvisitar
	}: Props = $props();

	let lienzo: HTMLCanvasElement | undefined = $state();
	let marco: HTMLDivElement | undefined = $state();
	// Período de envoltura: múltiplo de la grilla base para que la deriva
	// diagonal vuelva sin salto de posición (las cajas varían por hash, pero
	// con blur no se percibe el cambio de forma).
	const PERIODO = MANZANA * 8;
	const VEL_X = MANZANA * 0.25;
	const VEL_Y = MANZANA * 0.12;
	// Propósito: cámara en px de mundo iso; decide la ventana visible.
	// Qué falla si: se desfasa del hit-test y el click abre otro terreno.
	// Efecto: pan con arrastre en explorable, centrada al inicio.
	let cam = $state({ x: 0, y: 0 });
	let cajas: { x: number; y: number; w: number; h: number; username: string }[] = [];
	// Propósito: el cubo ocupado bajo el cursor se estira desde su base
	// (crece zh por frames). Qué falla si: se desplaza entero y flota.
	// Efecto: extrusión más alta + sombra, anulado con reduced-motion.
	let hover = $state<string | null>(null);
	let elev = $state(0);
	const ELEV_MAX = 35;
	// Propósito: cubo clickeado queda seleccionado (estirado fijo con borde
	// propio) aunque el hover pase a otro; click en vacío lo suelta.
	// Efecto: hover y selección conviven sin pisarse (multi después).
	let elegido = $state<string | null>(null);
	// Propósito: zoom con ruedita centrado en el cursor (0.5–2.5).
	// Qué falla si: diverge de proy/hit-test y el click abre otro terreno.
	// Efecto: escala el dibujo y ajusta la cámara para fijar el punto bajo el cursor.
	let zoom = $state(1);
	const ZOOM_MIN = 0.5;
	const ZOOM_MAX = 2.5;
	let zoomPendiente: { cursorX: number; cursorY: number; factor: number } | null = null;
	let zoomFrame = 0;

	let menu = $state<{ x: number; y: number; username: string } | null>(null);

	const ALTURA_MANZANA = 0.55;

	// Propósito: fotos de perfil cacheadas por username para pintar la tapa
	// del cubo ocupado. crossOrigin anonymous por CORS (picsum); si no carga,
	// la tapa queda en tinta (fallback). Sin estado reactivo: el redraw llega
	// solo cuando la imagen avisa que cargó.
	const fotos = new Map<string, HTMLImageElement>();
	const fotosFallidas = new Set<string>();
	function fotoDe(username: string, url: string | null | undefined): HTMLImageElement | null {
		if (!url) return null;
		if (fotosFallidas.has(username)) return null;
		const vieja = fotos.get(username);
		if (vieja) {
			if (vieja.dataset['url'] !== url) fotos.delete(username);
			else return vieja.complete && vieja.naturalWidth > 0 ? vieja : null;
		}
		const img = new Image();
		img.crossOrigin = 'anonymous';
		img.decoding = 'async';
		img.dataset['url'] = url;
		img.onload = () => requestAnimationFrame(dibujar);
		img.onerror = () => fotosFallidas.add(username);
		img.src = url;
		fotos.set(username, img);
		return null;
	}

	// Propósito: tapa del cubo ocupado con la foto COMPLETA (fit: se ve
	// entera, con fondo de tinta donde no llega); si no hay foto (o falló)
	// pinta tinta plena. Efecto: la superficie ES la foto.
	function tapaOcupada(
		ctx: CanvasRenderingContext2D,
		cx: number,
		cy: number,
		hw: number,
		hd: number,
		img: HTMLImageElement | null,
		borde: string
	) {
		ctx.save();
		ctx.beginPath();
		ctx.moveTo(cx, cy - hd);
		ctx.lineTo(cx + hw, cy);
		ctx.lineTo(cx, cy + hd);
		ctx.lineTo(cx - hw, cy);
		ctx.closePath();
		if (img) {
			ctx.clip();
			// Cover: la foto ocupa TODA la superficie (se recorta lo que sobra).
			ctx.fillStyle = PALETA.loteFondo;
			ctx.fillRect(cx - hw, cy - hd, hw * 2, hd * 2);
			const bw = hw * 2;
			const bh = hd * 2;
			const s = Math.max(bw / img.naturalWidth, bh / img.naturalHeight);
			const dw = img.naturalWidth * s;
			const dh = img.naturalHeight * s;
			ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
		} else {
			ctx.fillStyle = PALETA.loteFondo;
			ctx.fill();
		}
		ctx.restore();
		ctx.strokeStyle = borde;
		ctx.lineWidth = 1.5;
		ctx.beginPath();
		ctx.moveTo(cx, cy - hd);
		ctx.lineTo(cx + hw, cy);
		ctx.lineTo(cx, cy + hd);
		ctx.lineTo(cx - hw, cy);
		ctx.closePath();
		ctx.stroke();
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

	// Propósito: con filtro del mapa, los que coinciden se dibujan plenos y
	// al frente (reagrupo visual cliente); el resto atenuado. Sin filtro
	// todo pleno. Efecto: el continente de coincidencias se lee junto.
	function coincide(pl: Parcela): boolean {
		if (!resalto) return false;
		return (pl.atributos ?? []).some((a) => a.clave === resalto.clave && a.valor === resalto.valor);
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
		const tw = ISO_TW * zoom;
		const th = ISO_TH * zoom;
		const ox = W / 2 - (cam.x - cam.y) * (tw / 2);
		const oy = H / 2 - (cam.x + cam.y) * (th / 2) + 60;

		// Alcance visible por inversa iso en las 4 esquinas (culling).
		const invZ = (sx: number, sy: number) => {
			const syc = sy;
			return { x: syc / th + sx / tw, y: syc / th - sx / tw };
		};
		const esquinas = [
			invZ(-ox, -oy - 200),
			invZ(W - ox, -oy - 200),
			invZ(-ox, H - oy + 100),
			invZ(W - ox, H - oy + 100)
		];
		const xs = esquinas.map((e) => e.x);
		const ys = esquinas.map((e) => e.y);
		const mx0 = Math.floor(Math.min(...xs)) - 1;
		const mx1 = Math.ceil(Math.max(...xs)) + 1;
		const my0 = Math.floor(Math.min(...ys)) - 1;
		const my1 = Math.ceil(Math.max(...ys)) + 1;

		const proy = (wx: number, wy: number, wz = 0) => {
			const p = isoProyecta(wx - cam.x, wy - cam.y);
			return { x: p.x * zoom + W / 2, y: p.y * zoom + H / 2 + 60 };
		};

		// Manzanas ordenadas de atrás hacia adelante (pintor).
		const celdas: { mx: number; my: number }[] = [];
		for (let mx = mx0; mx <= mx1; mx++) for (let my = my0; my <= my1; my++) celdas.push({ mx, my });
		celdas.sort((a, b) => a.mx + a.my - (b.mx + b.my));
		// Ocupadas por username→plot para saltearles el contorno base.
		const ocupadas = new Set(parcelas.map((pl) => pl.plot.x + ',' + pl.plot.y));

		for (const { mx, my } of celdas) {
			const c = manzanaCaja(mx, my);
			const fw = c.w / MANZANA;
			const fd = c.h / MANZANA;
			const fx = mx + c.dx / MANZANA + fw / 2;
			const fy = my + c.dy / MANZANA + fd / 2;
			const p = proy(fx, fy);
			const hw = ((fw + fd) / 2) * (ISO_TW / 2) * zoom;
			const hd = ((fw + fd) / 2) * (ISO_TH / 2) * zoom;
			if (p.x < -160 || p.x > W + 160 || p.y < -160 || p.y > H + 160) continue;
			const zh = ALTURA_MANZANA * 12 * zoom;
			prisma(
				ctx,
				p.x,
				p.y,
				hw,
				hd,
				zh,
				PALETA.manzanaLuz,
				PALETA.manzanaMedia,
				PALETA.manzanaSombra
			);
			// Sin contorno base en ocupadas: el overlay pinta su propio borde
			// y el de abajo quedaría como doble línea fantasma.
			if (ocupadas.has(mx + ',' + my)) continue;
			ctx.strokeStyle = PALETA.bordeManzana;
			ctx.lineWidth = 1.5;
			ctx.beginPath();
			ctx.moveTo(p.x, p.y - zh - hd);
			ctx.lineTo(p.x + hw, p.y - zh);
			ctx.lineTo(p.x, p.y - zh + hd);
			ctx.lineTo(p.x - hw, p.y - zh);
			ctx.closePath();
			ctx.stroke();
		}

		// Lotes de usuarios: tapa ocupada pintada entera, sin nombres flotantes.
		// Re-layout cliente: sin mover nada en DB, los que coinciden con el
		// filtro se dibujan al final (encima) y plenos; el resto atenuado.
		const orden = [...parcelas].slice(0, 400).sort((a, b) => {
			if (resalto)
				return (
					Number(coincide(a)) - Number(coincide(b)) || a.plot.x + a.plot.y - (b.plot.x + b.plot.y)
				);
			return a.plot.x + a.plot.y - (b.plot.x + b.plot.y);
		});
		for (const pl of orden) {
			// Manzana ocupada: se pinta TODA la tapa del cubo (misma geometría
			// que el bloque) con tinta de ocupado y borde. Sin nombres flotantes.
			const c = manzanaCaja(pl.plot.x, pl.plot.y);
			const fw = c.w / MANZANA;
			const fd = c.h / MANZANA;
			const fx = pl.plot.x + c.dx / MANZANA + fw / 2;
			const fy = pl.plot.y + c.dy / MANZANA + fd / 2;
			const p = proy(fx, fy);
			if (p.x < -160 || p.x > W + 160 || p.y < -160 || p.y > H + 160) continue;
			const hw = ((fw + fd) / 2) * (ISO_TW / 2) * zoom;
			const hd = ((fw + fd) / 2) * (ISO_TH / 2) * zoom;
			const zh = ALTURA_MANZANA * 12 * zoom;
			const sel = seleccion === pl.username;
			const ok = resalto ? coincide(pl) : true;
			// Elevación: el elegido queda estirado fijo; el hover estira temporal.
			const extra = elegido === pl.username ? ELEV_MAX : hover === pl.username ? elev : 0;
			ctx.save();
			if (resalto && !ok) ctx.globalAlpha = 0.35;
			cajas.push({
				x: p.x - hw - 8,
				y: p.y - zh - hd - 8 - extra,
				w: hw * 2 + 16,
				h: hd * 2 + 16 + extra,
				username: pl.username
			});
			// Tapa ocupada: la superficie ES la foto del dueño (fallback a tinta).
			const img = fotoDe(pl.username, pl.foto_url);
			const borde =
				sel || elegido === pl.username || (resalto && ok) ? PALETA.bordePlot : PALETA.bordeManzana;
			if (extra > 0) {
				prisma(
					ctx,
					p.x,
					p.y,
					hw,
					hd,
					zh + extra,
					PALETA.loteFondo,
					PALETA.manzanaMedia,
					PALETA.manzanaSombra
				);
				tapaOcupada(ctx, p.x, p.y - zh - extra, hw, hd, img, PALETA.bordePlot);
			} else {
				tapaOcupada(ctx, p.x, p.y - zh, hw, hd, img, borde);
			}
			ctx.restore();
		}
	}

	$effect(() => {
		// Suscribe runes para un solo redraw por cambio.
		void parcelas;
		void seleccion;
		void resalto;
		void cam.x;
		void cam.y;
		void zoom;
		void explorable;
		void hover;
		void elev;
		void elegido;
		requestAnimationFrame(dibujar);
	});

	// Propósito: anima la elevación por frames hasta ELEV_MAX; con
	// reduced-motion salta directo. Efecto: transición suave del cubo.
	let animId = 0;
	function animarElev(hayHover: boolean) {
		cancelAnimationFrame(animId);
		const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
		if (reduce) {
			elev = hayHover ? ELEV_MAX : 0;
			return;
		}
		const paso = (t0: number, desde: number, meta: number) => (ahora: number) => {
			const t = Math.min(1, (ahora - t0) / 200);
			const ease = 1 - Math.pow(1 - t, 3);
			elev = desde + (meta - desde) * ease;
			if (t < 1) animId = requestAnimationFrame(paso(t0, desde, meta));
			else elev = meta;
		};
		animId = requestAnimationFrame((ahora) => paso(ahora, elev, hayHover ? ELEV_MAX : 0)(ahora));
	}

	// Propósito: deriva ambiente infinita para el feed: la cámara avanza sola
	// en diagonal y envuelve por período de grilla. Qué falla si: se dibuja
	// oculta y gasta batería. Efecto: un redraw por frame solo si visible,
	// fijo con reduced-motion, sin interacción.
	let derivaId = 0;
	let derivaVisible = true;
	function bucleDeriva(antes: number): void {
		derivaId = requestAnimationFrame((ahora) => {
			const dt = Math.min(0.1, (ahora - antes) / 1000);
			if (derivaVisible && document.visibilityState === 'visible' && !explorable) {
				cam = {
					x: (cam.x + VEL_X * dt + PERIODO) % PERIODO,
					y: (cam.y + VEL_Y * dt + PERIODO) % PERIODO
				};
			}
			bucleDeriva(ahora);
		});
	}

	onMount(() => {
		const quitarRueda = () => lienzo?.removeEventListener('wheel', alRueda);
		if (lienzo && explorable && !deriva) {
			lienzo.addEventListener('wheel', alRueda, { passive: false });
		}
		if (!deriva) return quitarRueda;
		const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
		dibujar();
		if (reduce) return;
		const io = new IntersectionObserver(
			(es) => {
				derivaVisible = es.some((e) => e.isIntersecting);
			},
			{ threshold: 0 }
		);
		if (marco) io.observe(marco);
		const alVis = () => dibujar();
		document.addEventListener('visibilitychange', alVis);
		bucleDeriva(performance.now());
		return () => {
			quitarRueda();
			cancelAnimationFrame(derivaId);
			io.disconnect();
			document.removeEventListener('visibilitychange', alVis);
		};
	});

	function hit(px: number, py: number): string | null {
		for (let i = cajas.length - 1; i >= 0; i--) {
			const c = cajas[i];
			if (px >= c.x && px <= c.x + c.w && py >= c.y && py <= c.y + c.h) return c.username;
		}
		return null;
	}

	function alClick(e: MouseEvent) {
		if (!explorable || !lienzo) return;
		// Click post-arrastre no selecciona: solo el click quieto (<6px desde el inicio del gesto).
		const mov = Math.hypot(e.clientX - inicioGesto.x, e.clientY - inicioGesto.y);
		if (mov > 6) return;
		const r = lienzo.getBoundingClientRect();
		const px = e.clientX - r.left;
		const py = e.clientY - r.top;
		// Hit-test en terreno: inversa iso a mundo y caja más cercana.
		const wx = isoInversa(
			px - r.width / 2 + (cam.x - cam.y) * (ISO_TW / 2),
			py - r.height / 2 - 60 + ((cam.x + cam.y) * ISO_TH) / 2
		);
		void wx;
		for (let i = cajas.length - 1; i >= 0; i--) {
			const c = cajas[i];
			if (px >= c.x && px <= c.x + c.w && py >= c.y && py <= c.y + c.h) {
				elegido = c.username;
				onterreno?.(c.username);
				return;
			}
		}
		elegido = null;
		onvacio?.();
	}

	// Propósito: click derecho en terreno ocupado abre el menú Visitar;
	// en vacío lo cierra. Efecto: el padre navega a /user/:username.
	function alContexto(e: MouseEvent) {
		if (!explorable || !lienzo) return;
		e.preventDefault();
		const r = lienzo.getBoundingClientRect();
		const u = hit(e.clientX - r.left, e.clientY - r.top);
		menu = u ? { x: e.clientX - r.left, y: e.clientY - r.top, username: u } : null;
	}

	// Arrastre para mover la cámara en modo explorable
	let arrastrando = false;
	let ultimo = { x: 0, y: 0 };
	// Dónde empezó el gesto: el click post-arrastre se suprime comparando
	// contra acá (ultimo se mueve con el paneo y mentiría quietud).
	let inicioGesto = { x: 0, y: 0 };
	function alDown(e: PointerEvent) {
		if (!explorable) return;
		menu = null;
		arrastrando = true;
		ultimo = { x: e.clientX, y: e.clientY };
		inicioGesto = { x: e.clientX, y: e.clientY };
		(lienzo as HTMLCanvasElement).setPointerCapture(e.pointerId);
	}
	function alMove(e: PointerEvent) {
		if (arrastrando || !explorable) {
			if (arrastrando && explorable) {
				// El arrastre en pantalla se invierte a mundo con la inversa iso.
				const dx = e.clientX - ultimo.x;
				const dy = e.clientY - ultimo.y;
				const d = isoInversa(dx, dy);
				cam = { x: cam.x - d.x, y: cam.y - d.y };
				ultimo = { x: e.clientX, y: e.clientY };
			}
			return;
		}
		if (!lienzo) return;
		const r = lienzo.getBoundingClientRect();
		const u = hit(e.clientX - r.left, e.clientY - r.top);
		lienzo.style.cursor = u ? 'pointer' : '';
		if (u !== hover) {
			hover = u;
			animarElev(u !== null);
		}
	}
	function alUp() {
		arrastrando = false;
	}

	// Propósito: zoom con ruedita centrado en el cursor (arriba acerca,
	// abajo aleja, 0.5–2.5). Qué falla si: la página scrollea o el punto
	// bajo el cursor se desplaza. Efecto: preventDefault + fijar el mundo
	// bajo el cursor; throttle a un cambio por frame, instantáneo con reduced-motion.
	function mundoDe(px: number, py: number, z: number): { x: number; y: number } {
		const r = lienzo?.getBoundingClientRect();
		const W = r?.width ?? 300;
		const H = r?.height ?? 240;
		const inv = isoInversa((px - W / 2) / z, (py - H / 2 - 60) / z);
		return { x: inv.x + cam.x, y: inv.y + cam.y };
	}
	function aplicarZoom(cursorX: number, cursorY: number, factor: number) {
		const antes = mundoDe(cursorX, cursorY, zoom);
		const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
		const meta = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom * factor));
		if (meta === zoom) return;
		if (reduce) {
			zoom = meta;
			const r = lienzo?.getBoundingClientRect();
			const W = r?.width ?? 300;
			const H = r?.height ?? 240;
			const inv = isoInversa((cursorX - W / 2) / meta, (cursorY - H / 2 - 60) / meta);
			cam = { x: antes.x - inv.x, y: antes.y - inv.y };
			return;
		}
		// Animado: interpola zoom y recalcula cámara al final de cada paso
		// para mantener el punto bajo el cursor.
		const desde = zoom;
		const t0 = performance.now();
		const paso = (ahora: number) => {
			const t = Math.min(1, (ahora - t0) / 150);
			const z = desde + (meta - desde) * t;
			zoom = z;
			const r = lienzo?.getBoundingClientRect();
			const W = r?.width ?? 300;
			const H = r?.height ?? 240;
			const inv = isoInversa((cursorX - W / 2) / z, (cursorY - H / 2 - 60) / z);
			cam = { x: antes.x - inv.x, y: antes.y - inv.y };
			if (t < 1) requestAnimationFrame(paso);
		};
		requestAnimationFrame(paso);
	}
	function alRueda(e: WheelEvent) {
		if (!explorable || deriva) return;
		e.preventDefault();
		const r = lienzo?.getBoundingClientRect();
		if (!r) return;
		zoomPendiente = {
			cursorX: e.clientX - r.left,
			cursorY: e.clientY - r.top,
			factor: e.deltaY < 0 ? 1.12 : 1 / 1.12
		};
		if (zoomFrame) return;
		zoomFrame = requestAnimationFrame(() => {
			zoomFrame = 0;
			if (!zoomPendiente) return;
			const { cursorX, cursorY, factor } = zoomPendiente;
			zoomPendiente = null;
			aplicarZoom(cursorX, cursorY, factor);
		});
	}
</script>

<div
	bind:this={marco}
	class="ciudad-fondo h-full w-full overflow-hidden {explorable
		? ''
		: deriva
			? 'pointer-events-none blur-[3px] brightness-[1.03] saturate-[0.55]'
			: 'pointer-events-none blur-[1.5px] brightness-[1.02] saturate-[0.6]'}"
	aria-hidden={explorable ? undefined : 'true'}
>
	<canvas
		bind:this={lienzo}
		class="block h-full w-full touch-none {explorable ? 'cursor-grab active:cursor-grabbing' : ''}"
		onclick={alClick}
		oncontextmenu={alContexto}
		onpointerdown={alDown}
		onpointermove={alMove}
		onpointerup={alUp}
		aria-label={explorable
			? 'Ciudad explorable: arrastrá para moverte, ruedita para acercar o alejar, clic en un lote para filtrar'
			: 'Fondo decorativo de la ciudad'}
		title={explorable ? 'Ruedita: acercar (arriba) / alejar (abajo)' : undefined}
	></canvas>
	{#if menu}
		<div class="absolute inset-0 z-30" role="presentation" onclick={() => (menu = null)}>
			<div
				role="menu"
				tabindex={-1}
				aria-label={`Terreno de ${menu.username}: opciones`}
				class="absolute rounded-lg border border-ink-300 bg-paper-raised p-1 shadow-lg"
				style={`left: ${menu.x}px; top: ${menu.y}px;`}
				onclick={(e) => e.stopPropagation()}
				onkeydown={() => {}}
			>
				<button
					type="button"
					role="menuitem"
					class="cursor-pointer rounded-md px-3 py-2 text-body font-bold text-ink-900 hover:bg-paper"
					onclick={() => menu && onvisitar?.(menu.username)}
				>
					Visitar la casa de {menu.username}
				</button>
			</div>
		</div>
	{/if}
	{#if parcelas.length === 0}
		<p
			class="pointer-events-none absolute inset-x-0 top-6 text-center text-caption font-semibold text-ink-700"
		>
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
