<script lang="ts">
	import { caida } from '$lib/voz/messages';
	/**
	 * @component CiudadFondo
	 * @description Capa fina sobre camara/zoom/hitTest/dibujo/cacheFotos/cargaZonas:
	 * solo orquesta canvas, gestos y carga por rectángulo visible.
	 *
	 * @prop {Parcela[]} parcelas - Base inicial (el mapa completa por zonas).
	 * @prop {boolean} explorable - Interactiva con pan/zoom/hit-test.
	 * @prop {boolean} deriva - Deriva ambiente (feed).
	 */
	import { ISO_TH, ISO_TW, MANZANA, PALETA, isoProject, manzanaCaja } from '$lib/features/world/ciudad';
	import { avanzarInercia, rectVisible } from '$lib/features/world/camara';
	import { ZOOM_MAX, ZOOM_MIN, ZOOM_SIMPLE, applyZoom } from '$lib/features/world/zoom';
	import { golpear, type CajaPantalla } from '$lib/features/world/hitTest';
	import { geometriaCaja } from '$lib/features/world/dibujo';
	import { areaClicCubo, dibujarCubo, opacidadCubo } from '$lib/features/world/cubo';
	import { crearEstadoFotos } from '$lib/features/world/photoCache';
	import { labelCaja, lodDe, canShowPhoto } from '$lib/features/world/caja';
	import { entradasListaAccesible, vecinoEnDireccion, type Direccion } from '$lib/features/world/tecladoMapa';
	import { DETALLE, THEME } from '$lib/design-system/tokens';
	import { DURACIONES_MS, MAPA_MOV, quiereMovimientoReducido } from '$lib/design-system/movimiento';
	import { FACTOR_DOBLE_TOQUE, esDobleToque, factorPellizco, pellizcoVale, type Toque } from '$lib/features/world/gestos';
	import { CHUNK, DEBOUNCE_MS, cargarRect } from '$lib/features/world/cargaZonas';
	import { worldApi, type Parcela } from '$lib/features/world/api';
	import EstadoVista from '$lib/design-system/primitives/ViewState.svelte';
	import { onMount } from 'svelte';
	void CHUNK;

	type Props = {
		parcelas: Parcela[];
		avenidas?: string[];
		explorable?: boolean;
		deriva?: boolean;
		seleccion?: string | null;
		resalto?: { clave: string; valor: string } | null;
		coincidentes?: string[] | null;
		seguidos?: string[] | null;
		viaje?: { x: number; y: number } | null;
		onvista?: (r: { x0: number; y0: number; x1: number; y1: number }) => void;
		onterreno?: (username: string) => void;
		onvacio?: () => void;
		onvisitar?: (username: string) => void;
	};

	let {
		parcelas,
		explorable = false,
		deriva = false,
		seleccion = null,
		resalto = null,
		coincidentes = null,
		seguidos = null,
		viaje = null,
		onterreno,
		onvacio,
		onvisitar,
		onvista
	}: Props = $props();

	let canvas: HTMLCanvasElement | undefined = $state();
	let marco: HTMLDivElement | undefined = $state();
	const PERIODO = MANZANA * 8;
	const VEL_X = MANZANA * 0.25;
	const VEL_Y = MANZANA * 0.12;
	// Propósito: cámara en mundo iso; decide la ventana visible y el rect a pedir.
	// Qué falla si: se desfasa del hit-test. Efecto: pan con arrastre.
	let cam = $state({ x: 0, y: 0 });
	let cajas: CajaPantalla[] = [];
	let hover = $state<string | null>(null);
	let elev = $state(0);
	const ELEV_MAX = 35;
	let elegido = $state<string | null>(null);
	// Propósito: zoom con ruedita centrado en cursor (0.3–4 de MAPA-06, simple bajo 0.8).
	// Qué falla si: diverge de dibujo/hit-test. Efecto: escala + cámara fijada.
	let zoom = $state(1);
	let zoomPendiente: { cursorX: number; cursorY: number; factor: number } | null = null;
	let zoomFrame = 0;
	let menu = $state<{ x: number; y: number; username: string } | null>(null);
	let largoId: ReturnType<typeof setTimeout> | undefined;
	let largoDisparo = false;
	const punteros = new Map<number, { x: number; y: number }>();
	let pellizcoDist = 0;
	let ultimoToque: Toque | null = null;

	// Carga por rectángulo visible: debounce + abort + caché por chunk.
	let cacheZonas = new Map<string, Parcela[]>();
	let extraZonas = $state<Parcela[]>([]);
	let loadingZona = $state(false);
	let errorZona: string | null = $state(null);
	let debounceId: ReturnType<typeof setTimeout> | undefined;
	let abortZonas: AbortController | null = null;
	const vistas = $derived.by(() => {
		const base = [...parcelas, ...extraZonas];
		const vistos = new Set<string>();
		return base.filter((p) => (vistos.has(p.username) ? false : (vistos.add(p.username), true)));
	});

	// Altura base del cubo: el prisma debe leerse como volumen (las caras
	// laterales de 6px se perdían y la manzana parecía plana).
	const ALTURA_MANZANA = 1.4;
	const estadoFotos = crearEstadoFotos();
	const fotos = new Map<string, HTMLImageElement>();
	const fotoDe = (username: string, url: string | null | undefined, privada = false): HTMLImageElement | null => {
		if (privada || !url) return null;
		if (!canShowPhoto({ username, n_posts: 0 }, lodDe(zoom), url)) return null;
		if (!estadoFotos.puedePedir(username)) return null;
		const vieja = fotos.get(username);
		if (vieja) {
			if (vieja.dataset['url'] !== url) {
				fotos.delete(username);
				estadoFotos.ver(username, url);
			} else return vieja.complete && vieja.naturalWidth > 0 ? vieja : null;
		} else estadoFotos.ver(username, url);
		if (fotos.size >= 200) {
			const primera = fotos.keys().next().value;
			if (primera !== undefined) fotos.delete(primera);
		}
		const img = vieja && vieja.dataset['url'] === url ? vieja : new Image();
		img.crossOrigin = 'anonymous';
		img.decoding = 'async';
		img.dataset['url'] = url;
		img.onload = () => requestAnimationFrame(dibujar);
		img.onerror = () => estadoFotos.registrarFallo(username);
		if (!img.src.endsWith(url)) img.src = url;
		fotos.set(username, img);
		return null;
	}

	const tapaOcupada = (
		ctx: CanvasRenderingContext2D,
		cx: number,
		cy: number,
		hw: number,
		hd: number,
		img: HTMLImageElement | null,
		borde: string
	) => {
		ctx.save();
		ctx.beginPath();
		ctx.moveTo(cx, cy - hd);
		ctx.lineTo(cx + hw, cy);
		ctx.lineTo(cx, cy + hd);
		ctx.lineTo(cx - hw, cy);
		ctx.closePath();
		if (img) {
			ctx.clip();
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

	const rombo = (
		ctx: CanvasRenderingContext2D,
		cx: number,
		cy: number,
		hw: number,
		hd: number,
		color: string
	) => {
		ctx.fillStyle = color;
		ctx.beginPath();
		ctx.moveTo(cx, cy - hd);
		ctx.lineTo(cx + hw, cy);
		ctx.lineTo(cx, cy + hd);
		ctx.lineTo(cx - hw, cy);
		ctx.closePath();
		ctx.fill();
	}

	const prisma = (
		ctx: CanvasRenderingContext2D,
		cx: number,
		cy: number,
		hw: number,
		hd: number,
		zh: number,
		luz: string,
		media: string,
		sombra: string
	) => {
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

	const coincide = (pl: Parcela): boolean => {
		if (coincidentes) return coincidentes.includes(pl.username);
		if (!resalto) return false;
		return (pl.atributos ?? []).some((a) => a.clave === resalto.clave && a.valor === resalto.valor);
	}
	const hayResalto = $derived(coincidentes ? true : resalto);

	// Propósito: un redraw por cambio; a zoom lejano cajas sin foto ni texto.
	// Qué falla si: dibuja oculta y gasta batería. Efecto: pinta ventana visible.
	const dibujar = () => {
		const cv = canvas;
		if (!cv) return;
		if (document.visibilityState === 'hidden') return;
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
		// Suelo DIS-05: tono manzana tenue por 4×4 + nombre de barrio a zoom bajo.
		if (zoom < 0.5) {
			ctx.save();
			ctx.globalAlpha = 0.03;
			ctx.fillStyle = THEME.ink600;
			ctx.fillRect(0, 0, W, H);
			ctx.restore();
			ctx.save();
			ctx.fillStyle = THEME.ink600;
			ctx.font = 'bold 12px sans-serif';
			ctx.textAlign = 'center';
			ctx.fillText('Barrio Centro', W / 2, 24);
			ctx.restore();
		}

		const r = rectVisible(cam, zoom, W, H);
		const celdas: { mx: number; my: number }[] = [];
		for (let mx = r.x0; mx <= r.x1; mx++) for (let my = r.y0; my <= r.y1; my++) celdas.push({ mx, my });
		celdas.sort((a, b) => a.mx + a.my - (b.mx + b.my));
		const ocupadas = new Set(vistas.map((pl) => pl.plot.x + ',' + pl.plot.y));

		for (const { mx, my } of celdas) {
			const g = geometriaCaja(mx, my, cam, zoom, W, H);
			if (g.x < -160 || g.x > W + 160 || g.y < -160 || g.y > H + 160) continue;
			const zh = ALTURA_MANZANA * 12 * zoom;
			prisma(ctx, g.x, g.y, g.hw, g.hd, zh, PALETA.manzanaLuz, PALETA.manzanaMedia, PALETA.manzanaSombra);
			if (ocupadas.has(mx + ',' + my)) continue;
			ctx.strokeStyle = PALETA.bordeManzana;
			ctx.lineWidth = 1.5;
			ctx.beginPath();
			ctx.moveTo(g.x, g.y - zh - g.hd);
			ctx.lineTo(g.x + g.hw, g.y - zh);
			ctx.lineTo(g.x, g.y - zh + g.hd);
			ctx.lineTo(g.x - g.hw, g.y - zh);
			ctx.closePath();
			ctx.stroke();
		}

		const orden = [...vistas].slice(0, 500).sort((a, b) => {
			if (hayResalto)
				return (
					Number(coincide(a)) - Number(coincide(b)) || a.plot.x + a.plot.y - (b.plot.x + b.plot.y)
				);
			return a.plot.x + a.plot.y - (b.plot.x + b.plot.y);
		});
		for (const pl of orden) {
			const g = geometriaCaja(pl.plot.x, pl.plot.y, cam, zoom, W, H);
			if (g.x < -160 || g.x > W + 160 || g.y < -160 || g.y > H + 160) continue;
			const zh = ALTURA_MANZANA * 12 * zoom;
			const sel = seleccion === pl.username;
			const buscaActiva = Boolean(hayResalto);
			const ok = buscaActiva ? coincide(pl) : true;
			// Batch por color + lote simple: >150 visibles salta minis/atributo.
			const extra = elegido === pl.username ? ELEV_MAX : hover === pl.username ? elev : 0;
			// DIS-16: el cubo se apoya sobre la manzana (base en su tapa).
			const baseCubo = g.y - zh;
			const area = areaClicCubo(g.x, baseCubo, g.hw, g.hd, zh, extra);
			cajas.push({ x: area.x, y: area.y, w: area.w, h: area.h, username: pl.username });
			const img = fotoDe(pl.username, pl.foto_url, pl.privada ?? false);
			// DIS-16: cubo iso (tapa+izquierda+derecha) con tinta por tipo y elevación.
			dibujarCubo(
				ctx,
				g.x,
				baseCubo,
				g.hw,
				g.hd,
				{
					username: pl.username,
					tipo: pl.tipo,
					tipo_cuenta: pl.tipo_cuenta,
					n_posts: pl.n_posts,
					privada: pl.privada,
					nombre: pl.nombre,
					foto_url: pl.foto_url
				},
				{
					altura: zh,
					elev: extra,
					seleccionado: sel === true,
					opacidad: opacidadCubo(buscaActiva, ok),
					photo: img,
					zoom,
					simple: orden.length > 150
				}
			);
			// Propósito: distintivo de grupo en el canvas (GRUP-04): pastilla
			// oscura con "G" sobre la caja. Si falla, la caja sigue operable.
			if (pl.tipo === 'grupo') {
				const bx = g.x + g.hw - 10;
				const by = g.y - zh - g.hd - 12;
				ctx.fillStyle = DETALLE.tierra;
				ctx.beginPath();
				ctx.arc(bx, by, 9 * Math.max(0.7, zoom), 0, Math.PI * 2);
				ctx.fill();
				ctx.fillStyle = DETALLE.blanco;
				ctx.font = `bold ${Math.round(11 * Math.max(0.7, zoom))}px sans-serif`;
				ctx.textAlign = 'center';
				ctx.textBaseline = 'middle';
				ctx.fillText('G', bx, by + 0.5);
			}
		// MAPA-07: punto dorado sobre la caja de cada seguido.
			if (seguidos?.includes(pl.username)) {
				ctx.fillStyle = DETALLE.ocre;
				ctx.beginPath();
				ctx.arc(g.x - g.hw + 10, g.y - zh - g.hd - 12, 5 * Math.max(0.7, zoom), 0, Math.PI * 2);
				ctx.fill();
			}
		}
	}

	// Propósito: pedir el rect visible con debounce; cancela la anterior.
	// Qué falla si: lo viejo pisa lo nuevo. Efecto: zonas al día o error con reintento.
	const pedirZonas = () => {
		if (!explorable || deriva) return;
		clearTimeout(debounceId);
		debounceId = setTimeout(async () => {
			const r = cvTamRect();
			if (!r) return;
			abortZonas?.abort();
			const ctrl = new AbortController();
			abortZonas = ctrl;
			loadingZona = true;
			errorZona = null;
			try {
				const { parcelas: todas, abortada } = await cargarRect(
					r,
					cacheZonas,
					(rr, signal) => worldApi.plots(rr, signal),
					null,
					ctrl.signal
				);
				if (abortada || ctrl.signal.aborted) return;
				const base = new Set(parcelas.map((p) => p.username));
				extraZonas = todas.filter((p) => !base.has(p.username));
			} catch {
				if (!ctrl.signal.aborted) errorZona = caida('cargar esta zona.');
			} finally {
				if (!ctrl.signal.aborted) loadingZona = false;
			}
		}, DEBOUNCE_MS);
	}

	const cvTamRect = () => {
		const r = canvas?.getBoundingClientRect();
		if (!r) return null;
		return rectVisible(cam, zoom, Math.max(300, r.width), Math.max(240, r.height));
	}

	const reintentarZona = () => {
		cacheZonas.clear();
		pedirZonas();
	}

	$effect(() => {
		void vistas;
		void seleccion;
		void resalto;
		void coincidentes;
		void seguidos;
		void cam.x;
		void cam.y;
		void zoom;
		void explorable;
		void hover;
		void elev;
		void elegido;
		requestAnimationFrame(dibujar);
	});

	$effect(() => {
		if (!viaje) return;
		// Propósito: vuelo de cámara 450ms ease-in-out; con reduced-motion salta.
		// Qué falla si: interrumpe un arrastre. Efecto: centra la caja destino.
		const destino = { x: viaje.x + 0.5, y: viaje.y + 0.5 };
		if (quiereMovimientoReducido()) {
			cam = destino;
			return;
		}
		const desde = { ...cam };
		const t0 = performance.now();
		const step = (ahora: number) => {
			const t = Math.min(1, (ahora - t0) / DURACIONES_MS.vueloMapa);
			const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
			cam = { x: desde.x + (destino.x - desde.x) * e, y: desde.y + (destino.y - desde.y) * e };
			if (t < 1) id = requestAnimationFrame(step);
		};
		let id = requestAnimationFrame(step);
		return () => cancelAnimationFrame(id);
	});

	$effect(() => {
		void cam.x;
		void cam.y;
		void zoom;
		pedirZonas();
		const r = cvTamRect();
		if (r) onvista?.(r);
	});

	let animId = 0;
	const animarElev = (hayHover: boolean) => {
		cancelAnimationFrame(animId);
		const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
		if (reduce) {
			elev = hayHover ? ELEV_MAX : 0;
			return;
		}
		const step = (t0: number, desde: number, meta: number) => (ahora: number) => {
			const t = Math.min(1, (ahora - t0) / 200);
			const ease = 1 - Math.pow(1 - t, 3);
			elev = desde + (meta - desde) * ease;
			if (t < 1) animId = requestAnimationFrame(step(t0, desde, meta));
			else elev = meta;
		};
		animId = requestAnimationFrame((ahora) => step(ahora, elev, hayHover ? ELEV_MAX : 0)(ahora));
	}

	let derivaId = 0;
	let derivaVisible = true;
	const bucleDeriva = (antes: number): void => {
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
		const quitarRueda = () => canvas?.removeEventListener('wheel', alRueda);
		if (canvas && explorable && !deriva) canvas.addEventListener('wheel', alRueda, { passive: false });
		pedirZonas();
		const alVolver = () => {
			if (document.visibilityState === 'visible') {
				cacheZonas.clear();
				pedirZonas();
				dibujar();
			}
		};
		document.addEventListener('visibilitychange', alVolver);
		// DIS-08: atajos de teclado +/−/0 del mapa (el listener vive acá
		// porque zoom y cam son estado local del canvas).
		const alZoomTeclado = (e: Event) => {
			if (!explorable || !canvas) return;
			const r = canvas.getBoundingClientRect();
			const cx = r.width / 2;
			const cy = r.height / 2;
			const d = (e as CustomEvent<number>).detail ?? 0;
			const r2 = applyZoom(cam, zoom, cx, cy, Math.max(300, r.width), Math.max(240, r.height), d > 0 ? 1.25 : 0.8);
			cam = r2.cam;
			zoom = r2.zoom;
		};
		const alEncuadrar = () => {
			if (!explorable || vistas.length === 0) return;
			const p = vistas[0];
			cam = { x: p.plot.x + 0.5, y: p.plot.y + 0.5 };
		};
		window.addEventListener('mapa:zoom', alZoomTeclado);
		window.addEventListener('mapa:encuadrar', alEncuadrar);
		if (!deriva) return () => {
			quitarRueda();
			clearTimeout(debounceId);
			abortZonas?.abort();
			document.removeEventListener('visibilitychange', alVolver);
			window.removeEventListener('mapa:zoom', alZoomTeclado);
			window.removeEventListener('mapa:encuadrar', alEncuadrar);
		};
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
		bucleDeriva(performance.now());
		return () => {
			quitarRueda();
			clearTimeout(debounceId);
			abortZonas?.abort();
			io.disconnect();
			document.removeEventListener('visibilitychange', alVolver);
			window.removeEventListener('mapa:zoom', alZoomTeclado);
			window.removeEventListener('mapa:encuadrar', alEncuadrar);
		};
	});

	const alClick = (e: MouseEvent) => {
		if (!explorable || !canvas) return;
		if (largoDisparo) {
			largoDisparo = false;
			return;
		}
		const ahora = { x: e.clientX, y: e.clientY, t: performance.now() };
		// Propósito: doble toque acerca (MAPA-10); el tap simple selecciona.
		// Qué falla si: el segundo tap también selecciona. Efecto: zoom y sin selección.
		if (esDobleToque(ultimoToque, ahora)) {
			ultimoToque = null;
			const r = canvas.getBoundingClientRect();
			applyZoomLocal(ahora.x - r.left, ahora.y - r.top, FACTOR_DOBLE_TOQUE);
			return;
		}
		ultimoToque = ahora;
		const mov = Math.hypot(e.clientX - inicioGesto.x, e.clientY - inicioGesto.y);
		if (mov > 6) return;
		const rc = canvas.getBoundingClientRect();
		const u = golpear(cajas, e.clientX - rc.left, e.clientY - rc.top);
		if (u) {
			elegido = u;
			onterreno?.(u);
		} else {
			elegido = null;
			onvacio?.();
		}
	}

	const alContexto = (e: MouseEvent) => {
		if (!explorable || !canvas) return;
		e.preventDefault();
		const r = canvas.getBoundingClientRect();
		const u = golpear(cajas, e.clientX - r.left, e.clientY - r.top);
		menu = u ? { x: e.clientX - r.left, y: e.clientY - r.top, username: u } : null;
	}

	let arrastrando = false;
	let ultimo = { x: 0, y: 0 };
	let inicioGesto = { x: 0, y: 0 };
	// Propósito: inercia al soltar (fricción 0.92 de MAPA_MOV); con
	// reduced-motion se frena en seco. Qué falla si: deriva tras click.
	let vel = { x: 0, y: 0 };
	let inerciaId = 0;
	const alDown = (e: PointerEvent) => {
		if (!explorable) return;
		menu = null;
		largoDisparo = false;
		punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
		if (punteros.size === 2) {
			const [a, b] = [...punteros.values()];
			pellizcoDist = Math.hypot(a.x - b.x, a.y - b.y);
			clearTimeout(largoId);
			arrastrando = false;
			return;
		}
		arrastrando = true;
		ultimo = { x: e.clientX, y: e.clientY };
		inicioGesto = { x: e.clientX, y: e.clientY };
		(canvas as HTMLCanvasElement).setPointerCapture(e.pointerId);
		// Propósito: mantener presionado equivale a click derecho (celular sin ese botón).
		// Qué falla si: se dispara tras mover. Efecto: visita directa al perfil.
		clearTimeout(largoId);
		const sx = e.clientX;
		const sy = e.clientY;
		largoId = setTimeout(() => {
			if (!canvas) return;
			const r = canvas.getBoundingClientRect();
			const u = golpear(cajas, sx - r.left, sy - r.top);
			if (u && Math.hypot(sx - inicioGesto.x, sy - inicioGesto.y) < 10) {
				largoDisparo = true;
				arrastrando = false;
				onvisitar?.(u);
			}
		}, 500);
	}
	const alMove = (e: PointerEvent) => {
		if (punteros.has(e.pointerId)) punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
		if (punteros.size === 2 && canvas) {
			const [a, b] = [...punteros.values()];
			const d = Math.hypot(a.x - b.x, a.y - b.y);
			const r = canvas.getBoundingClientRect();
			if (pellizcoVale(pellizcoDist, d)) {
				applyZoomLocal((a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, factorPellizco(pellizcoDist, d));
				pellizcoDist = d;
			}
			return;
		}
		if (Math.hypot(e.clientX - inicioGesto.x, e.clientY - inicioGesto.y) > 10) clearTimeout(largoId);
		if (arrastrando && explorable) {
			const dx = e.clientX - ultimo.x;
			const dy = e.clientY - ultimo.y;
			const wx = dy / zoom / ISO_TH + dx / zoom / ISO_TW;
			const wy = dy / zoom / ISO_TH - dx / zoom / ISO_TW;
			cam = { x: cam.x - wx, y: cam.y - wy };
			vel = { x: -wx, y: -wy };
			ultimo = { x: e.clientX, y: e.clientY };
			return;
		}
		if (!explorable || !canvas) return;
		const r = canvas.getBoundingClientRect();
		const u = golpear(cajas, e.clientX - r.left, e.clientY - r.top);
		canvas.style.cursor = u ? 'pointer' : '';
		if (u !== hover) {
			hover = u;
			animarElev(u !== null);
		}
	}
	const alUp = (e?: PointerEvent) => {
		arrastrando = false;
		clearTimeout(largoId);
		if (e) punteros.delete(e.pointerId);
		if (punteros.size < 2) pellizcoDist = 0;
		// Inercia: decae con MAPA_MOV.friccion hasta frenar (<0.002); ver avanzarInercia.
		if (explorable && !deriva && !quiereMovimientoReducido() && (Math.abs(vel.x) > 0.002 || Math.abs(vel.y) > 0.002)) {
			cancelAnimationFrame(inerciaId);
			const step = () => {
				const r = avanzarInercia(cam, vel, MAPA_MOV.friccion, false);
				vel = r.vel;
				cam = r.cam;
				if (!r.activa) return;
				inerciaId = requestAnimationFrame(step);
			};
			inerciaId = requestAnimationFrame(step);
		} else vel = { x: 0, y: 0 };
	}

	// Propósito: teclado sobre el canvas (MAPA-09: flechas eligen el cubo
	// vecino más cercano, Enter abre, Esc cierra, +/- zoom).
	// Qué falla si: interfiere con la card. Efecto: operación sin mouse.
	const alTeclado = (e: KeyboardEvent) => {
		if (!explorable) return;
		const puntos = vistas.map((p) => ({ username: p.username, x: p.plot.x, y: p.plot.y }));
		const dir: Direccion | null =
			e.key === 'ArrowLeft' ? 'izquierda'
			: e.key === 'ArrowRight' ? 'derecha'
			: e.key === 'ArrowUp' ? 'arriba'
			: e.key === 'ArrowDown' ? 'abajo'
			: null;
		if (dir) {
			const sig = vecinoEnDireccion(puntos, elegido ?? seleccion ?? null, dir);
			if (sig && sig !== (elegido ?? seleccion)) {
				elegido = sig;
				onterreno?.(sig);
			}
			e.preventDefault();
			return;
		} else if (e.key === 'Enter') {
			const sel = elegido ?? seleccion;
			if (sel) {
				onterreno?.(sel);
				e.preventDefault();
			}
			return;
		} else if (e.key === 'Escape') {
			if (elegido ?? seleccion) {
				elegido = null;
				onvacio?.();
				e.preventDefault();
			}
			return;
		} else if (e.key === '+' || e.key === '=') {
			const r = canvas?.getBoundingClientRect();
			applyZoomLocal((r?.width ?? 300) / 2, (r?.height ?? 240) / 2, 1.15);
			e.preventDefault();
		} else if (e.key === '-') {
			const r = canvas?.getBoundingClientRect();
			applyZoomLocal((r?.width ?? 300) / 2, (r?.height ?? 240) / 2, 1 / 1.15);
			e.preventDefault();
		}
	}

	const applyZoomLocal = (cursorX: number, cursorY: number, factor: number) => {
		const r = canvas?.getBoundingClientRect();
		const W = r?.width ?? 300;
		const H = r?.height ?? 240;
		const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
		const meta = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom * factor));
		if (meta === zoom) return;
		const before = applyZoom(cam, zoom, cursorX, cursorY, W, H, 1);
		void before;
		const res = applyZoom(cam, zoom, cursorX, cursorY, W, H, factor);
		if (reduce) {
			zoom = res.zoom;
			cam = res.cam;
			return;
		}
		const desde = zoom;
		const camDesde = cam;
		const t0 = performance.now();
		const step = (ahora: number) => {
			const t = Math.min(1, (ahora - t0) / DURACIONES_MS.zoomMapa);
			const z = desde + (res.zoom - desde) * t;
			zoom = z;
			const inv = applyZoom(camDesde, desde, cursorX, cursorY, W, H, z / desde);
			cam = inv.cam;
			if (t < 1) requestAnimationFrame(step);
		};
		requestAnimationFrame(step);
	}
	const alRueda = (e: WheelEvent) => {
		if (!explorable || deriva) return;
		e.preventDefault();
		const r = canvas?.getBoundingClientRect();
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
			applyZoomLocal(cursorX, cursorY, factor);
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
		bind:this={canvas}
		class="block h-full w-full touch-none {explorable ? 'cursor-grab active:cursor-grabbing' : ''}"
		tabindex={explorable ? 0 : -1}
		role={explorable ? 'application' : 'img'}
		aria-live={explorable ? 'polite' : undefined}
		onclick={alClick}
		oncontextmenu={alContexto}
		onpointerdown={alDown}
		onpointermove={alMove}
		onpointerup={alUp}
		onpointercancel={alUp}
		onkeydown={alTeclado}
		aria-label={explorable
			? `Ciudad explorable: arrastrá o pellizcá para moverte, ruedita o pellizco para acercar, clic para abrir, mantener presionado o click derecho para visitar${seleccion ? `, caja seleccionada: ${seleccion}` : ''}`
			: 'Fondo decorativo de la ciudad'}
		title={explorable ? 'Ruedita: acercar (arriba) / alejar (abajo)' : undefined}
	></canvas>
	<p class="sr-only" role="status" aria-live="polite">
		{seleccion
			? (() => {
					const pl = vistas.find((v) => v.username === seleccion);
					return pl
						? labelCaja({
								username: pl.username,
								tipo: pl.tipo,
								tipo_cuenta: pl.tipo_cuenta,
								n_posts: pl.n_posts,
								privada: pl.privada ?? false
							})
						: `Caja seleccionada: ${seleccion}`;
				})()
			: 'Ninguna caja seleccionada'}
	</p>
	{#if explorable}
		<ul class="sr-only" aria-label="Cajas de la ciudad">
			{#each entradasListaAccesible(vistas) as e (e.username)}
				<li><button type="button" onclick={() => onterreno?.(e.username)}>{e.etiqueta}</button></li>
			{/each}
		</ul>
	{/if}
	{#if menu}
		<div class="absolute inset-0 z-nav" role="presentation" onclick={() => (menu = null)}>
			<div
				role="menu"
				tabindex={-1}
				aria-label={`Perfil de ${menu.username}: opciones`}
				class="absolute border border-ink-300 bg-paper-raised p-1 shadow-lg"
				style={`left: ${menu.x}px; top: ${menu.y}px;`}
				onclick={(e) => e.stopPropagation()}
				onkeydown={() => {}}
			>
				<button
					type="button"
					role="menuitem"
					class="cursor-pointer px-3 py-2 text-body font-bold text-ink-900 hover:bg-paper"
					onclick={() => menu && onvisitar?.(menu.username)}
				>
					Visitar la casa de {menu.username}
				</button>
			</div>
		</div>
	{/if}
	{#if loadingZona}
		<div class="pointer-events-none absolute inset-x-0 top-6 mx-auto w-64" role="status" aria-busy="true">
			<EstadoVista cargando={true} error={null} vacio={false} titleVacio="" textVacio="">
				<span></span>
			</EstadoVista>
		</div>
	{/if}
	{#if errorZona}
		<div class="absolute inset-x-0 top-6 z-mapa-overlay mx-auto w-fit border border-ink-300 bg-paper-raised p-3 text-center">
			<p class="mb-2 text-body text-danger">{errorZona}</p>
			<button type="button" class="cursor-pointer px-3 py-1 font-bold" onclick={reintentarZona}>
				Reintentar zona
			</button>
		</div>
	{/if}
	{#if vistas.length === 0 && !loadingZona && !errorZona}		<p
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
