<script lang="ts">
	/**
	 * @component TableroPapelitos
	 * @description Paño horizontal de papelitos arrastrables (PostaFlip) con
	 *              siembra en abanico, persistencia con throttle y rueda
	 *              vertical→lateral. Virtualiza el montado (solo la vista +
	 *              un papel de margen; solapes e insignias se calculan sobre
	 *              datos, no sobre el DOM) y persiste la cámara en
	 *              sessionStorage (`posta-tablero-camara`). Más lista
	 *              accesible con links a /postas.
	 * @prop {Posta[]} postas - Lista ya filtrada/ordenada a mostrar.
	 * @prop {() => void} [onchange] - Tras resolver/borrar (recarga el dueño).
	 */

	import { onDestroy, onMount, untrack } from 'svelte';
	import type { Posta } from '$lib/domain/posta';
	import {
		anchoPano,
		encajarGrid,
		acotar,
		acotarY,
		ALTO_MAX,
		posicionInicial,
		acotarZoom,
		ZOOM,
		CAMARA_KEY,
		cajaEnVista,
		gruposSolape,
		ordenarPila,
		abanico,
		TOPE_PILA,
		PAPEL_H_FALLBACK,
		clavePila,
		rotarPila,
		nivelZoom,
		agruparCercanas,
		centroide,
		categoriaMayoritaria,
		offsetCascada,
		RADIO_AGRUPAR,
		anchoPapel
	} from '$lib/features/postas/tablero';
	import { categorias } from '$lib/stores/categorias.svelte';
	import type { Caja } from '$lib/features/postas/tablero';
	import { postasApi } from '$lib/features/postas/api';
	import { session } from '$lib/stores/session.svelte';
	import {
		suscribirTablero,
		textoActividad,
		textoPresencia,
		type EstadoVivo,
		type EventoVivo
	} from '$lib/features/postas/vivo';
	import { haceRelativo } from '$lib/utils/format';
	import { toast } from '$lib/stores/toast.svelte';
	import PostaFlip from '$lib/features/postas/PostaFlip.svelte';
	import PilaExplorador from '$lib/features/postas/PilaExplorador.svelte';
	import {
		Bell,
		ChevronLeft,
		ChevronRight,
		Layers,
		Link2,
		Maximize,
		Minimize,
		Moon,
		Shuffle,
		Sun,
		X
	} from '@lucide/svelte';

	interface Props {
		postas: Posta[];
		onchange?: () => void;
		/** Slug de categoría para atenuar (fantasma) en vez de ocultar. */
		categoria?: string;
		/** Click derecho en el fondo del paño: publicar ahí (x, y del paño). */
		onfondo?: (x: number, y: number) => void;
		/** Deep-link: id de posta a centrar y resaltar. */
		postaInicial?: string | null;
		/** Deep-link: coordenadas de paño a centrar. */
		xInicial?: number | null;
		yInicial?: number | null;
		/** Modo presentación: esconde presencia, actividad, avisos y toolbar de zoom/noche. */
		limpio?: boolean;
	}

	let {
		postas,
		onchange,
		categoria = 'Todas',
		onfondo,
		postaInicial = null,
		xInicial = null,
		yInicial = null,
		limpio = false
	}: Props = $props();

	let pos = $state(new Map<string, { x: number; y: number }>());
	let ultimoEnvio = 0;
	let pendientes = new Map<string, { x: number; y: number }>();
	// Posición previa confirmada por papel pendiente: rollback optimista.
	let pendientesPrevias = new Map<string, { x: number; y: number } | null>();
	// Cola FIFO de lotes: un POST a la vez, en orden, sin pisarse.
	let colaEnvios: Promise<void> = Promise.resolve();
	let ancho = $derived(anchoPano(postas.length));
	// Último movimiento local por papel: si un evento remoto llega dentro de
	// la ventana, el vecino lo está arrastrando acá y no se pisa.
	let movidoLocal = new Map<string, number>();
	let estadoVivo = $state<EstadoVivo>('reconectando');
	let ultimaRecarga = 0;
	let recargaPendiente = false;
	let recargaTimer: ReturnType<typeof setTimeout> | null = null;
	let viajandoTimers = new Set<ReturnType<typeof setTimeout>>();
	let cortarVivo: (() => void) | null = null;
	// Papeles viajando por movida remota: halo "manos ajenas" mientras viajan.
	let viajando = $state(new Set<string>());
	// Actividad reciente: últimos 10 eventos del WS en rioplatense.
	let actividad = $state<{ texto: string; cuando: number }[]>([]);
	// Presencia: cuántos vecinos miran (sin identidad).
	let presencia = $state(1);
	// Orden local: el último tocado queda arriba (z local, sin persistir).
	let frente = $state<string[]>([]);
	// Alto real medido por papel (hitbox); fallback 300 hasta que arrastre/medición avise.
	let altos = $state(new Map<string, number>());
	// Papel en arrastre ahora: va arriba temporal (z boost) hasta soltar.
	let arrastrado = $state<string | null>(null);
	// Rotación por pila (clave = id más vieja del grupo): cuántas veces se cicló.
	let rotadas = $state(new Map<string, number>());
	// Peek: id de arriba levantada al costado mientras se mantiene la insignia.
	let peek = $state<string | null>(null);
	// Explorador de pila: ids de la pila abierta en el panel lateral (fan-out visual no persistente).
	let explorador = $state<string[] | null>(null);
	// Paño en pantalla completa (requestFullscreen con fallback).
	let esCompleta = $state(false);
	// Zoom de cámara del paño (0.5–1.5) con origen en el cursor aprox.
	let zoom = $state(1);
	// Cámara del mundo infinito (coords de mundo en el centro del viewport).
	let camX = $state(1600);
	let camY = $state(550);
	let origenX = $state(50);
	let origenY = $state(50);
	// Modo noche del tablón: corcho nocturno con luz cálida (localStorage).
	let noche = $state(false);
	// Tour de bienvenida: 3 pasos, solo primera visita (localStorage posta-tour-visto).
	const PASOS_TOUR = [
		'Arrastrá el fondo para mirar el tablón',
		'Click abre la posta, click derecho la voltea',
		'Mantené tu papel para moverlo donde quieras'
	];
	let tour = $state(-1);
	let tourRef: HTMLElement | null = $state(null);
	let tourOrigen: HTMLElement | null = null;
	// Memoria de sesión: si localStorage falla, el tour no reaparece.
	let tourVistoSesion = false;
	// Avisos: eventos del WS llegados con el panel Actividad cerrado.
	let actividadAbierta = $state(false);
	let noVistos = $state(0);
	// Selector de pilas: abre la lista de pilas para elegir el explorador.
	let selectorPilas = $state(false);
	// Deep-link: posta resaltada al llegar con ?posta=ID.
	let resaltada = $state<string | null>(null);
	let vistaEnlaceAplicada = $state(false);

	/** Cajas actuales con tamaño real (w por categoría, h medido o 300). */
	function cajaDe(id: string, i: number): { x: number; y: number; w: number; h: number } {
		const q = pos.get(id) ?? posicionInicial(i);
		const cat = postas.find((p) => p.id === id)?.categoria ?? '';
		return { x: q.x, y: q.y, w: anchoPapel(cat), h: altos.get(id) ?? PAPEL_H_FALLBACK };
	}

	/** Todas las cajas actuales (para pilas). */
	function todasLasCajas(): Map<string, Caja> {
		const m = new Map<string, Caja>();
		postas.forEach((p, i) => m.set(p.id, cajaDe(p.id, i)));
		return m;
	}

	/** Grupos de solape ordenados por antigüedad (vieja primero = arriba). */
	let pilas = $derived.by(() => {
		const ids = postas.map((p) => p.id);
		const creadas = new Map(postas.map((p) => [p.id, p.created_at]));
		return gruposSolape(ids, todasLasCajas()).map((g) => ordenarPila(g, creadas));
	});

	/** Orden visible de una pila aplicando la rotación del ciclo. */
	function ordenVisible(pila: string[]): string[] {
		return rotarPila(pila, rotadas.get(clavePila(pila)) ?? 0);
	}

	// Propósito: la posición guardada es la real (semántica); el CLIENTE
	// decide la representación. En zoom alto cada papel de una pila se
	// muestra en CASCADA (+18px por nivel, vieja arriba); en zoom medio se
	// mantiene el apilado actual; en zoom bajo colapsa a burbuja.
	let nivel = $derived(nivelZoom(zoom));

	/** Nivel de cascada de un papel dentro de su pila (0 = base). */
	function nivelCascada(id: string): number {
		if (nivel !== 'individual') return 0;
		for (const pila of pilas) {
			const vis = ordenVisible(pila);
			const k = vis.indexOf(id);
			if (k >= 0) return k;
		}
		return 0;
	}

	/** Offset visual de cascada (no toca pos: solo representación). */
	function desfase(id: string): { dx: number; dy: number } {
		return offsetCascada(nivelCascada(id));
	}

	// Propósito: grupos cercanos que colapsan a burbuja con zoom bajo.
	// Solo ids con posición real; determinista por agruparCercanas.
	let burbujas = $derived.by(() => {
		if (nivel !== 'burbuja') return [] as string[][];
		const pts = postas
			.filter((p) => pos.has(p.id))
			.map((p) => ({ id: p.id, x: pos.get(p.id)!.x, y: pos.get(p.id)!.y }));
		return agruparCercanas(pts, RADIO_AGRUPAR);
	});

	/** ¿El papel está colapsado dentro de una burbuja? (no se monta). */
	function enBurbuja(id: string): boolean {
		if (nivel !== 'burbuja') return false;
		return burbujas.some((g) => g.includes(id));
	}

	/** Centroide de una burbuja (coordenadas de paño). */
	function centroBurbuja(g: string[]): { x: number; y: number } {
		return centroide(g.map((id) => ({ id, x: pos.get(id)?.x ?? 0, y: pos.get(id)?.y ?? 0 })));
	}

	/** Categoría mayoritaria de una burbuja (para el color del borde). */
	function catBurbuja(g: string[]): string | null {
		return categoriaMayoritaria(
			g.map((id) => postas.find((p) => p.id === id)?.categoria ?? '').filter(Boolean)
		);
	}

	// Propósito: click en la burbuja hace zoom-in centrado ahí, sin abrir
	// nada más. Con reduced-motion el salto es instantáneo.
	function acercarBurbuja(g: string[]) {
		const c = centroBurbuja(g);
		const calma = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		zoom = 1;
		desplazarA(c.x, c.y, !calma, 0);
		abrirExplorador(g);
	}

	/** ¿Es la de arriba visible de su pila? (lleva alfiler + insignia). */
	function esTope(id: string): boolean {
		for (const pila of pilas) {
			const vis = ordenVisible(pila);
			if (vis.includes(id)) return vis[vis.length - 1] === id;
		}
		return false;
	}

	function pilaDe(id: string): string[] {
		for (const pila of pilas) if (pila.includes(id)) return ordenVisible(pila);
		return [];
	}

	function zDe(id: string): number {
		if (arrastrado === id) return 10000;
		if (peek === id) return 9999;
		// El toque manual manda: lo último tocado queda arriba de todo,
		// incluso sobre su pila. La pila solo ordena al resto por antigüedad.
		const i = frente.indexOf(id);
		if (i >= 0) {
			const base = 1000 + i + 1;
			return esFantasma(id) ? base - 1000 : base;
		}
		for (const pila of pilas) {
			const vis = ordenVisible(pila);
			const k = vis.indexOf(id);
			if (k >= 0) {
				// La más vieja (última en vis) queda arriba; base alta para
				// que la pila entera supere a los sueltos.
				const base = 100 + k * 10;
				return esFantasma(id) ? base - 1000 : base;
			}
		}
		return esFantasma(id) ? -1000 : 0;
	}

	/** ¿El papel va atenuado? Por categoría distinta o por no coincidir con la búsqueda. */
	function esFantasma(id: string): boolean {
		const p = postas.find((q) => q.id === id);
		if (!p) return false;
		if (categoria !== 'Todas' && p.categoria !== categoria) return true;
		if (busqueda.trim() && !coincide(p, busqueda)) return true;
		return false;
	}

	// Búsqueda del tablero: ilumina coincidencias (título/cuerpo/autor).
	let busqueda = $state('');
	let indiceBusqueda = $state(0);
	let contenedor: HTMLElement | null = $state(null);
	let pano: HTMLElement | null = $state(null);
	// Viewport en coordenadas de mundo (desde la cámara, sin scroll
	// nativo): solo se montan los papeles dentro de la vista + 1 de margen.
	let vista = $state({ l: -400, t: -400, w: 4000, h: 800 });

	/** Recalcula la vista desde la cámara (mundo infinito, admite negativos). */
	function vistaDeCamara(): { l: number; t: number; w: number; h: number } {
		if (!contenedor || zoom <= 0) return vista;
		const w = contenedor.clientWidth / zoom;
		const h = contenedor.clientHeight / zoom;
		// Margen extra de un papel + aire en bordes para no cortar a medias.
		const M = 420;
		return { l: camX - w / 2 - M, t: camY - h / 2 - M, w: w + M * 2, h: h + M * 2 };
	}

	/** Papeles dentro de la vista: los únicos montados en el DOM. */
	let visibles = $derived(
		postas.filter((p, i) => {
			const q = pos.get(p.id) ?? posicionInicial(i);
			return cajaEnVista(
				{ x: q.x, y: q.y, w: anchoPapel(p.categoria), h: altos.get(p.id) ?? PAPEL_H_FALLBACK },
				vista
			);
		})
	);

	// Rastrea la cámara (el mundo se mueve por transform, sin scroll nativo).
	function actualizarVista() {
		vista = vistaDeCamara();
		guardarScroll();
	}

	// Propósito: persiste scroll + zoom en sessionStorage con throttles
	// separados (scroll 500 ms, zoom 800 ms); al cerrar la pestaña se olvida.
	let ultimoGuardadoScroll = 0;
	let ultimoGuardadoZoom = 0;
	function guardarCamara(zoomActual = zoom) {
		guardarScroll();
		guardarZoomSolo(zoomActual);
	}
	function guardarScroll() {
		const ahora = Date.now();
		if (ahora - ultimoGuardadoScroll < 500 || !contenedor) return;
		ultimoGuardadoScroll = ahora;
		guardarCamaraDato();
	}
	function guardarZoomSolo(zoomActual: number) {
		const ahora = Date.now();
		if (ahora - ultimoGuardadoZoom < 800 || !contenedor) return;
		ultimoGuardadoZoom = ahora;
		guardarCamaraDato(zoomActual);
	}
	function guardarCamaraDato(zoomActual = zoom) {
		if (!contenedor) return;
		try {
			sessionStorage.setItem(CAMARA_KEY, JSON.stringify({ camX, camY, zoom: zoomActual }));
		} catch {
			// Sin storage la cámara igual funciona en la sesión.
		}
	}

	// Propósito: restaura la cámara guardada (camX/camY/zoom); admite
	// negativos (mundo infinito). Acepta el formato viejo (scrollLeft/Top)
	// y lo convierte a cámara para no perder la vista.
	function restaurarCamara() {
		const nodo: HTMLElement | null = contenedor;
		if (!nodo) return;
		try {
			const crudo = sessionStorage.getItem(CAMARA_KEY);
			if (!crudo) {
				encuadrarContenido();
				return;
			}
			const dato = JSON.parse(crudo) as {
				camX?: unknown;
				camY?: unknown;
				scrollLeft?: unknown;
				scrollTop?: unknown;
				zoom?: unknown;
			};
			if (
				typeof dato.zoom !== 'number' ||
				!Number.isFinite(dato.zoom) ||
				dato.zoom < ZOOM.min ||
				dato.zoom > ZOOM.max
			)
				return;
			zoom = acotarZoom(dato.zoom);
			if (typeof dato.camX === 'number' && Number.isFinite(dato.camX)) camX = acotar(dato.camX);
			else if (typeof dato.scrollLeft === 'number' && Number.isFinite(dato.scrollLeft))
				camX = acotar(dato.scrollLeft);
			if (typeof dato.camY === 'number' && Number.isFinite(dato.camY)) camY = acotar(dato.camY);
			else if (typeof dato.scrollTop === 'number' && Number.isFinite(dato.scrollTop))
				camY = acotar(dato.scrollTop);
		} catch {
			// Sin storage o dato roto se arranca con la cámara por defecto.
			return;
		}
		actualizarVista();
	}

	// Propósito: sin cámara guardada ni deep-link, centra en el centroide
	// del contenido (zona linda, no el origen vacío ni la pila más gorda).
	function encuadrarContenido() {
		if (postaInicial || (typeof xInicial === 'number' && typeof yInicial === 'number')) return;
		if (pos.size === 0) return;
		let sx = 0;
		let sy = 0;
		let n = 0;
		for (const q of pos.values()) {
			sx += q.x;
			sy += q.y;
			n += 1;
		}
		if (n === 0) return;
		camX = acotar(Math.round(sx / n));
		camY = acotar(Math.round(sy / n));
		actualizarVista();
	}

	/** ¿La posta coincide con la búsqueda? Case-insensitive, título/cuerpo/autor. */
	function coincide(p: Posta, q: string): boolean {
		const aguja = q.trim().toLowerCase();
		if (!aguja) return false;
		return [p.titulo, p.cuerpo ?? '', p.author_username ?? ''].some((t) =>
			t.toLowerCase().includes(aguja)
		);
	}

	/** Coincidencias actuales, en orden del paño (por x). */
	let halladas = $derived(
		!busqueda.trim()
			? []
			: [...postas]
					.filter((p) => coincide(p, busqueda))
					.sort((a, b) => {
						const ax = pos.get(a.id)?.x ?? 0;
						const bx = pos.get(b.id)?.x ?? 0;
						return ax - bx;
					})
	);

	// Propósito: centra la cámara en una coincidencia (scroll del contenedor),
	// esperando al montado (doble rAF + 3 reintentos) para no scrollear en vacío.
	function centrarEn(p: Posta) {
		const q = pos.get(p.id);
		if (!q || !contenedor) return;
		desplazarA(q.x, q.y, true, 0);
	}

	// Propósito: mueve el índice de la búsqueda y centra; avisa con toast suave si no hay.
	function irBusqueda(dir: 1 | -1) {
		if (halladas.length === 0) return;
		indiceBusqueda = (indiceBusqueda + dir + halladas.length) % halladas.length;
		const p = halladas[indiceBusqueda];
		if (p) centrarEn(p);
	}

	function teclaBusqueda(e: KeyboardEvent) {
		if (e.key === 'Enter') {
			e.preventDefault();
			irBusqueda(e.shiftKey ? -1 : 1);
		}
	}

	function limpiarBusqueda() {
		busqueda = '';
		indiceBusqueda = 0;
	}

	// Propósito: click derecho en el FONDO del paño (no en un papel) abre el
	// modal de publicar con esa posición preseleccionada. El contextmenu de
	// cada papel lo frena el propio PostaFlip (voltear), acá solo llega el fondo.
	function contextoFondo(e: MouseEvent) {
		const t = e.target as HTMLElement;
		if (t.closest('.papel-drag')) return;
		e.preventDefault();
		if (!pano || !onfondo || !contenedor) return;
		const r = contenedor.getBoundingClientRect();
		const px = encajarGrid(camX + (e.clientX - r.left - r.width / 2) / zoom);
		const py = encajarGrid(camY + (e.clientY - r.top - r.height / 2) / zoom);
		onfondo(px, py);
	}

	// Propósito: trae el papel al frente rotando el z local (sin persistir).
	function alFrente(id: string) {
		frente = [...frente.filter((f) => f !== id), id];
	}

	// Propósito: el PostaFlip avisa arrastre + alto medido; el arrastrado
	// va arriba temporal y su hitbox se registra para la pila.
	function avisoArrastre(id: string, activo: boolean, h: number) {
		arrastrado = activo ? id : null;
		if (h > 0) altos = new Map(altos).set(id, Math.round(h));
	}

	// Propósito: click en la insignia CICLA la pila (la siguiente por
	// antigüedad pasa arriba); es solo z local, no persiste.
	function ciclarPila(pila: string[]) {
		const clave = clavePila(pila);
		rotadas = new Map(rotadas).set(clave, ((rotadas.get(clave) ?? 0) + 1) % pila.length);
	}

	// Propósito: PEEK — mantener pulsada la insignia levanta la de arriba
	// a un costado (z + offset visual por traslación); al soltar vuelve.
	// El timeout de seguridad suelta aunque no llegue el pointerup.
	let peekTimer: ReturnType<typeof setTimeout> | null = null;
	let peekSeguro: ReturnType<typeof setTimeout> | null = null;
	function empezarPeek(id: string) {
		if (peekTimer) clearTimeout(peekTimer);
		if (peekSeguro) clearTimeout(peekSeguro);
		peekTimer = setTimeout(() => {
			peek = id;
			peekTimer = null;
			peekSeguro = setTimeout(soltarPeek, 5000);
		}, 350);
	}
	function soltarPeek() {
		if (peekTimer) clearTimeout(peekTimer);
		if (peekSeguro) clearTimeout(peekSeguro);
		peekTimer = null;
		peekSeguro = null;
		peek = null;
	}

	// Propósito: "desparramar" la pila gorda en abanico alrededor de su
	// centro. Solo las propias se persisten (mover del backend con
	// throttle); las ajenas se mueven solo en lo visual y vuelven al
	// recargar (ver title del botón).
	// Propósito: abrir el explorador lateral de una pila con fan-out
	// visual (abanico no persistente: vuelve a cascada al cerrar).
	// No rompe ciclar/peek/desparramar: solo representación.
	function abrirExplorador(pila: string[]) {
		const cx = pila.reduce((s, id) => s + (pos.get(id)?.x ?? 0), 0) / pila.length;
		const cy = pila.reduce((s, id) => s + (pos.get(id)?.y ?? 0), 0) / pila.length;
		const pts = abanico(cx, cy, pila.length);
		const previas = new Map<string, { x: number; y: number }>();
		const m = new Map(pos);
		pila.forEach((id, k) => {
			const actual = pos.get(id);
			if (actual) previas.set(id, actual);
			const pt = pts[k];
			if (pt) m.set(id, { x: pt.x, y: pt.y });
		});
		fanFuera = previas;
		pos = m;
		explorador = [...pila];
	}
	function cerrarExplorador() {
		if (!explorador) return;
		// Vuelve a cascada: restaura posiciones previas al fan-out.
		const m = new Map(pos);
		for (const id of explorador) {
			const prev = fanFuera.get(id);
			if (prev) m.set(id, prev);
			else m.delete(id);
		}
		pos = m;
		fanFuera = new Map();
		explorador = null;
	}
	let fanFuera = $state(new Map<string, { x: number; y: number }>());
	function desparramar(pila: string[]) {
		const cx =
			pila.reduce((s, id, k) => s + (pos.get(id)?.x ?? posicionInicial(k).x), 0) / pila.length;
		const cy =
			pila.reduce((s, id, k) => s + (pos.get(id)?.y ?? posicionInicial(k).y), 0) / pila.length;
		const pts = abanico(cx, cy, pila.length);
		const m = new Map(pos);
		pila.forEach((id, k) => {
			const pt = pts[k];
			if (!pt) return;
			m.set(id, pt);
			const p = postas.find((q) => q.id === id);
			if (p && session.esAutor(p.author_id)) {
				if (!pendientes.has(id)) pendientesPrevias.set(id, pos.get(id) ?? null);
				pendientes.set(id, pt);
				movidoLocal.set(id, Date.now());
			}
		});
		pos = m;
		rotadas = new Map(rotadas).set(clavePila(pila), 0);
		void volcarPendientes();
	}

	// Propósito: encola un lote (un envío a la vez, orden FIFO); cada
	// papel se reintenta 1 vez; si falla igual, revierte a la posición
	// previa confirmada para no dejar la UI en un estado nunca guardado.
	function encolarLote(
		lote: Map<string, { x: number; y: number }>,
		previas: Map<string, { x: number; y: number } | null>
	): void {
		colaEnvios = colaEnvios.then(() => enviarLote(lote, previas));
	}

	async function enviarLote(
		lote: Map<string, { x: number; y: number }>,
		previas: Map<string, { x: number; y: number } | null>
	): Promise<void> {
		for (const [pid, p] of lote) {
			try {
				await postasApi.mover(pid, p.x, p.y);
			} catch {
				try {
					await postasApi.mover(pid, p.x, p.y);
				} catch {
					const previa = previas.get(pid);
					const m = new Map(pos);
					if (previa) m.set(pid, previa);
					pos = m;
					toast.show('error', 'No se pudo guardar la posición, se restauró la anterior');
				}
			}
		}
	}

	async function volcarPendientes() {
		const lote = new Map(pendientes);
		const previas = new Map(pendientesPrevias);
		pendientes.clear();
		pendientesPrevias.clear();
		ultimoEnvio = Date.now();
		if (lote.size === 0) return;
		encolarLote(lote, previas);
	}

	// Propósito: pantalla completa del paño (requestFullscreen con
	// fallback por toast si no está disponible); Esc sale nativo.
	async function alternarCompleta() {
		const el = contenedor;
		if (!el) return;
		try {
			if (document.fullscreenElement) {
				await document.exitFullscreen();
			} else if (el.requestFullscreen) {
				await el.requestFullscreen();
			} else {
				toast.show('info', 'Tu navegador no soporta pantalla completa');
			}
		} catch {
			toast.show('error', 'No se pudo abrir la pantalla completa');
		}
	}
	function alCambiarCompleta() {
		esCompleta = document.fullscreenElement != null;
	}

	onMount(() => {
		sembrar();
		let tourVisto: string | null = null;
		try {
			noche = localStorage.getItem('posta-tablero-noche') === '1';
			tourVisto = localStorage.getItem('posta-tour-visto');
		} catch {
			// Sin storage el tablón arranca de día y sin tour persistido.
		}
		// En modo presentación no hay tour; si el storage falla, la memoria
		// de sesión evita que reaparezca en cada montado.
		if (!limpio && !tourVisto && !tourVistoSesion) tour = 0;
		restaurarCamara();
		actualizarVista();
		document.addEventListener('fullscreenchange', alCambiarCompleta);
		window.addEventListener('keydown', teclaTourGlobal);
		try {
			cortarVivo = suscribirTablero(
				alRecibirEvento,
				(e) => (estadoVivo = e),
				() => pedirRecarga()
			);
		} catch {
			// Sin WS el tablero sigue como hoy (fallback silencioso).
		}
	});
	onDestroy(() => {
		cortarVivo?.();
		document.removeEventListener('fullscreenchange', alCambiarCompleta);
		window.removeEventListener('keydown', teclaTourGlobal);
		for (const t of viajandoTimers) clearTimeout(t);
		viajandoTimers.clear();
		if (recargaTimer) clearTimeout(recargaTimer);
		recargaTimer = null;
		if (peekTimer) clearTimeout(peekTimer);
		if (peekSeguro) clearTimeout(peekSeguro);
	});

	/** Aplica un evento remoto: movida anima pos, el resto recarga (coalescada). */
	function alRecibirEvento(ev: EventoVivo) {
		if (ev.tipo === 'presencia') {
			presencia = ev.n;
			return;
		}
		if (ev.tipo === 'resync') {
			pedirRecarga();
			return;
		}
		if (ev.tipo === 'movida' && typeof ev.x === 'number' && typeof ev.y === 'number') {
			const titulo = postas.find((p) => p.id === ev.id)?.titulo;
			empujarActividad(textoActividad(ev, titulo));
			const hace = Date.now() - (movidoLocal.get(ev.id) ?? 0);
			// Ventana por evento: solo bloquea a ese papel, y caduca sola.
			if (hace < 2000) return;
			movidoLocal.delete(ev.id);
			// Limpieza: las entradas viejas de otros papeles no se acumulan.
			for (const [k, t] of movidoLocal) if (Date.now() - t >= 2000) movidoLocal.delete(k);
			// La transición CSS de .papel-drag (left/top con token slow) anima el viaje;
			// el halo marca las manos ajenas mientras se percibe el movimiento.
			pos = new Map(pos).set(ev.id, { x: encajarGrid(ev.x), y: encajarGrid(ev.y) });
			const v = new Set(viajando);
			v.add(ev.id);
			viajando = v;
			const id = ev.id;
			const t = setTimeout(() => {
				viajandoTimers.delete(t);
				const s = new Set(viajando);
				s.delete(id);
				viajando = s;
			}, 900);
			viajandoTimers.add(t);
			return;
		}
		if (ev.tipo === 'creada' || ev.tipo === 'resuelta' || ev.tipo === 'borrada') {
			const titulo = postas.find((p) => p.id === ev.id)?.titulo;
			empujarActividad(textoActividad(ev, titulo));
			pedirRecarga();
		}
	}

	// Recarga coalescada con throttle de 1s: varias en la ventana → una sola.
	function pedirRecarga() {
		const ahora = Date.now();
		if (ahora - ultimaRecarga < 1000) {
			recargaPendiente = true;
			if (recargaTimer) clearTimeout(recargaTimer);
			recargaTimer = setTimeout(
				() => {
					recargaTimer = null;
					recargaPendiente = false;
					ultimaRecarga = Date.now();
					onchange?.();
				},
				1000 - (ahora - ultimaRecarga)
			);
			return;
		}
		ultimaRecarga = ahora;
		onchange?.();
	}

	/** Guarda una línea de actividad (máx 10, la más nueva arriba). */
	function empujarActividad(texto: string) {
		actividad = [{ texto, cuando: Date.now() }, ...actividad].slice(0, 10);
		// En modo presentación no hay campanita: no se suma nada.
		if (!limpio && !actividadAbierta) noVistos += 1;
	}

	// Propósito: tour — avanza, retrocede o cierra marcando la visita;
	// al cerrar devuelve el foco al elemento que lo abrió (o al paño).
	function cerrarTour() {
		tour = -1;
		tourVistoSesion = true;
		try {
			localStorage.setItem('posta-tour-visto', '1');
		} catch {
			// Sin storage la memoria de sesión evita que reaparezca.
		}
		(tourOrigen ?? pano ?? contenedor)?.focus?.();
		tourOrigen = null;
	}

	// Propósito: foco al diálogo del tour y Escape para cerrarlo.
	$effect(() => {
		if (tour >= 0) {
			untrack(() => {
				if (!tourOrigen) tourOrigen = document.activeElement as HTMLElement | null;
				tourRef?.focus?.();
			});
		}
	});
	function teclaTour(e: KeyboardEvent) {
		if (e.key === 'Escape') cerrarTour();
	}
	// Escape global: cierra el tour aunque el foco esté fuera del diálogo.
	function teclaTourGlobal(e: KeyboardEvent) {
		if (e.key === 'Escape' && tour >= 0) cerrarTour();
		else if (e.key === 'Escape' && selectorPilas) selectorPilas = false;
	}

	// Propósito: centra la cámara en coordenadas de mundo (sin scroll
	// nativo); con reduced-motion el salto es instantáneo.
	function centrarEnXY(x: number, y: number, suave = true) {
		if (!contenedor) return;
		desplazarA(x, y, suave, 0);
	}

	// Mueve la cámara (mundo infinito, sin límites ni reintentos de layout).
	function desplazarA(x: number, y: number, suave: boolean, _intento: number) {
		const nodo = contenedor;
		if (!nodo) return;
		const calma = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		camX = acotar(x);
		camY = acotar(y);
		if (suave && !calma) {
			nodo.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 180 });
		}
		actualizarVista();
	}

	// Propósito: aplica el deep-link (?posta=ID o ?x=&y=) una vez que hay
	// posiciones sembradas; la posta se centra y resalta 3s.
	function aplicarVistaEnlace() {
		if (vistaEnlaceAplicada || !contenedor) return;
		if (postaInicial) {
			const i = postas.findIndex((p) => p.id === postaInicial);
			// Inexistente: se marca aplicado para no reintentar en cada effect.
			if (i < 0) {
				vistaEnlaceAplicada = true;
				return;
			}
			const q = pos.get(postaInicial) ?? posicionInicial(i);
			vistaEnlaceAplicada = true;
			centrarEnXY(q.x, q.y, false);
			resaltada = postaInicial;
			setTimeout(() => {
				if (resaltada === postaInicial) resaltada = null;
			}, 3000);
			return;
		}
		if (typeof xInicial === 'number' && typeof yInicial === 'number') {
			vistaEnlaceAplicada = true;
			centrarEnXY(acotar(xInicial), acotar(yInicial), false);
		}
	}

	// Propósito: copia el link de la vista actual (posta más cercana al
	// centro del viewport; si no hay, centro x/y). URL relativa, propaga ?limpio.
	async function compartirVista() {
		const cx = vista.l + vista.w / 2;
		const cy = vista.t + vista.h / 2;
		let mejor: Posta | null = null;
		let mejorD = Infinity;
		for (const p of postas) {
			const q = pos.get(p.id);
			if (!q) continue;
			const d = Math.hypot(q.x + anchoPapel(p.categoria) / 2 - cx, q.y + 150 - cy);
			if (d < mejorD) {
				mejorD = d;
				mejor = p;
			}
		}
		const limpioQ = limpio ? '&limpio=1' : '';
		let url: string;
		if (mejor) url = `/tablero?posta=${encodeURIComponent(mejor.id)}${limpioQ}`;
		else if (contenedor) url = `/tablero?x=${Math.round(cx)}&y=${Math.round(cy)}${limpioQ}`;
		else url = '/tablero';
		try {
			await navigator.clipboard.writeText(url);
			toast.show('info', 'Link copiado, compartilo donde quieras');
		} catch {
			toast.show('error', 'No se pudo copiar el link');
		}
	}

	// Propósito: click en el minimapa salta la cámara a ese punto del
	// mundo (vista de -100000–100000 en ambos ejes).
	function saltarMinimap(e: MouseEvent) {
		const t = e.currentTarget as HTMLElement;
		const r = t.getBoundingClientRect();
		if (r.width <= 0 || r.height <= 0) return;
		const fx = (e.clientX - r.left) / r.width;
		const fy = (e.clientY - r.top) / r.height;
		centrarEnXY(fx * 200000 - 100000, fy * 200000 - 100000, true);
	}

	// Rastrea el zoom para persistir la cámara (el scroll se guarda en
	// actualizarVista vía onscroll; el zoom no hace scroll por sí solo).
	// El zoom viaja como argumento real de guardado para que el linter
	// lo vea usado y el effect lo rastree igual.
	$effect(() => {
		guardarZoom(zoom);
	});

	function guardarZoom(z: number) {
		untrack(() => {
			guardarZoomSolo(z);
			actualizarVista();
		});
	}

	// Depende solo de la identidad de la lista: el cuerpo corre sin
	// rastrear, porque `sembrar` lee `pos` y lo escribe (rastrearlo = loop).
	$effect(() => {
		const lista = postas;
		untrack(() => {
			sembrarCon(lista);
			podarRotadas();
			aplicarVistaEnlace();
		});
	});

	// Limpieza: las claves de rotadas de pilas ya disueltas no se acumulan.
	function podarRotadas() {
		const vivas = new Set(pilas.map((p) => clavePila(p)));
		let cambio = false;
		const m = new Map(rotadas);
		for (const k of m.keys())
			if (!vivas.has(k)) {
				m.delete(k);
				cambio = true;
			}
		if (cambio) rotadas = m;
	}

	/** Siembra posiciones en abanico para las que llegan con NULL. */
	function sembrar() {
		sembrarCon(postas);
	}

	function sembrarCon(lista: Posta[]) {
		const m = new Map(pos);
		const sembradas: Caja[] = [...m.values()].map((q) => ({ ...q, w: 320, h: 300 }));
		lista.forEach((p, i) => {
			if (!m.has(p.id)) {
				const w = anchoPapel(p.categoria);
				const q =
					p.pos_x != null && p.pos_y != null
						? { x: encajarGrid(p.pos_x), y: encajarGrid(p.pos_y) }
						: posicionInicial(i, p.id, sembradas, w);
				m.set(p.id, q);
				sembradas.push({ ...q, w, h: 300 });
			}
		});
		if (m.size !== pos.size) pos = m;
	}

	// Propósito: deriva con inercia para el arrastre del fondo.
	// Devuelve el loop de drift: empujar acumula velocidad, frena solo (~0.94).
	function crearDeriva(
		_nodo: HTMLElement,
		calma: boolean
	): {
		empujar(vx: number, vy: number): void;
		destroy(): void;
	} {
		let vx = 0;
		let vy = 0;
		let raf = 0;
		function deriva() {
			if (Math.abs(vx) < 0.5 && Math.abs(vy) < 0.5) {
				raf = 0;
				return;
			}
			camX = acotar(camX + vx / zoom);
			camY = acotar(camY + vy / zoom);
			actualizarVista();
			vx *= 0.94;
			vy *= 0.94;
			raf = requestAnimationFrame(deriva);
		}
		return {
			empujar(dx: number, dy: number) {
				if (calma) {
					camX = acotar(camX + dx / zoom);
					camY = acotar(camY + dy / zoom);
					actualizarVista();
					return;
				}
				vx = Math.max(-90, Math.min(90, vx + dx));
				vy = Math.max(-90, Math.min(90, vy + dy));
				if (!raf) raf = requestAnimationFrame(deriva);
			},
			destroy() {
				if (raf) cancelAnimationFrame(raf);
			}
		};
	}

	/** Rueda: SOLO Ctrl/Cmd+rueda hace zoom (origen en el cursor) y la pinza
	 *  de dos dedos acerca/aleja. La rueda sin Ctrl no mueve la cámara: solo
	 *  el arrastre del fondo o el teclado la mueven (ver title/aria del paño);
	 *  sin zoom que hacer, no se previene el default. Con Shift, nativo. */
	function ruedaHorizontal(nodo: HTMLElement): { destroy(): void } {
		const girar = (e: WheelEvent) => {
			// Ctrl+rueda = zoom centrado en el cursor (Excalidraw): se
			// ajusta la cámara para que el punto bajo el cursor quede fijo.
			if (e.ctrlKey || e.metaKey) {
				e.preventDefault();
				const r = nodo.getBoundingClientRect();
				const mx = (e.clientX - r.left - r.width / 2) / zoom + camX;
				const my = (e.clientY - r.top - r.height / 2) / zoom + camY;
				const zNuevo = acotarZoom(zoom + (e.deltaY < 0 ? ZOOM.paso : -ZOOM.paso));
				camX = acotar(mx - (e.clientX - r.left - r.width / 2) / zNuevo);
				camY = acotar(my - (e.clientY - r.top - r.height / 2) / zNuevo);
				zoom = zNuevo;
				actualizarVista();
				return;
			}
			// Rueda sin Ctrl: no hace nada (el paneo es por arrastre del
			// fondo). No se llama preventDefault para no tragar el gesto.
			return;
		};
		// Pellizco con dos punteros: si la distancia crece, acerca.
		let pinza = new Map<number, { x: number; y: number }>();
		let dist0 = 0;
		const bajarPinza = (e: PointerEvent) => {
			pinza.set(e.pointerId, { x: e.clientX, y: e.clientY });
			if (pinza.size === 2) {
				const [a, b] = [...pinza.values()];
				dist0 = Math.hypot(a!.x - b!.x, a!.y - b!.y);
			}
		};
		const moverPinza = (e: PointerEvent) => {
			if (!pinza.has(e.pointerId) || pinza.size !== 2) return;
			pinza.set(e.pointerId, { x: e.clientX, y: e.clientY });
			const [a, b] = [...pinza.values()];
			const d = Math.hypot(a!.x - b!.x, a!.y - b!.y);
			if (Math.abs(d - dist0) > 24) {
				zoom = acotarZoom(zoom + (d > dist0 ? ZOOM.paso : -ZOOM.paso));
				dist0 = d;
			}
		};
		const soltarPinza = (e: PointerEvent) => pinza.delete(e.pointerId);
		nodo.addEventListener('wheel', girar, { passive: false });
		nodo.addEventListener('pointerdown', bajarPinza);
		nodo.addEventListener('pointermove', moverPinza);
		nodo.addEventListener('pointerup', soltarPinza);
		nodo.addEventListener('pointercancel', soltarPinza);
		return {
			destroy: () => {
				nodo.removeEventListener('wheel', girar);
				nodo.removeEventListener('pointerdown', bajarPinza);
				nodo.removeEventListener('pointermove', moverPinza);
				nodo.removeEventListener('pointerup', soltarPinza);
				nodo.removeEventListener('pointercancel', soltarPinza);
			}
		};
	}

	// Propósito: zoom por teclado (+/-/0) sin pelear con inputs del papel.
	function teclaZoom(e: KeyboardEvent) {
		const t = e.target as HTMLElement;
		if (t.closest('input, textarea, select')) return;
		if (e.key === '+' || e.key === '=') zoom = acotarZoom(zoom + ZOOM.paso);
		else if (e.key === '-' || e.key === '_') zoom = acotarZoom(zoom - ZOOM.paso);
		else if (e.key === '0') zoom = 1;
		else return;
	}

	// Propósito: alterna el modo noche del tablón y lo persiste.
	function alternarNoche() {
		noche = !noche;
		try {
			localStorage.setItem('posta-tablero-noche', noche ? '1' : '0');
		} catch {
			// Sin storage el modo igual aplica en la sesión.
		}
	}

	// Propósito: paneo por arrastre del fondo (mover hace scroll X/Y del
	// contenedor); al soltar deriva con la misma inercia de la rueda.
	// No pelea con el drag de papeles (.papel-drag) ni con links/botones,
	// y sin movimiento no hace nada (el click pasa intacto).
	function paneoFondo(nodo: HTMLElement): { destroy(): void } {
		const calma = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		const deriva = crearDeriva(nodo, calma);
		let activo = false;
		let movido = false;
		let inicioX = 0;
		let inicioY = 0;
		let camX0 = 0;
		let camY0 = 0;
		let ultimaX = 0;
		let ultimaY = 0;
		let velX = 0;
		let velY = 0;
		const bajar = (e: PointerEvent) => {
			// En táctil el botón no distingue: solo el mouse filtra por botón.
			if (e.pointerType === 'mouse' && e.button !== 0) return;
			// El segundo dedo es de la pinza de zoom (ruedaHorizontal):
			// el paneo suelta para no pelear con el zoom.
			if (e.isPrimary === false) {
				activo = false;
				nodo.style.cursor = '';
				return;
			}
			const t = e.target as HTMLElement;
			if (t.closest('.papel-drag, a, button, summary, input, textarea, select')) return;
			activo = true;
			movido = false;
			inicioX = ultimaX = e.clientX;
			inicioY = ultimaY = e.clientY;
			camX0 = camX;
			camY0 = camY;
			velX = velY = 0;
			nodo.setPointerCapture?.(e.pointerId);
		};
		const moverPano = (e: PointerEvent) => {
			if (!activo) return;
			const dx = e.clientX - inicioX;
			const dy = e.clientY - inicioY;
			if (!movido && Math.hypot(dx, dy) < 4) return;
			if (!movido) {
				movido = true;
				nodo.style.cursor = 'grabbing';
			}
			e.preventDefault();
			camX = acotar(camX0 - dx / zoom);
			camY = acotar(camY0 - dy / zoom);
			actualizarVista();
			// Velocidad del último tramo (invertida: el paño sigue la mano).
			velX = -(e.clientX - ultimaX);
			velY = -(e.clientY - ultimaY);
			ultimaX = e.clientX;
			ultimaY = e.clientY;
		};
		const soltar = (e: PointerEvent) => {
			if (!activo) return;
			activo = false;
			nodo.style.cursor = '';
			if (!movido) return;
			try {
				nodo.releasePointerCapture?.(e.pointerId);
			} catch {
				// Sin captura activa no hay nada que soltar.
			}
			deriva.empujar(calma ? 0 : velX * 8, calma ? 0 : velY * 8);
		};
		const tragarClick = (e: MouseEvent) => {
			if (!movido) return;
			movido = false;
			e.preventDefault();
			e.stopPropagation();
		};
		nodo.addEventListener('pointerdown', bajar);
		nodo.addEventListener('pointermove', moverPano);
		nodo.addEventListener('pointerup', soltar);
		nodo.addEventListener('pointercancel', soltar);
		nodo.addEventListener('click', tragarClick, true);
		return {
			destroy: () => {
				nodo.removeEventListener('pointerdown', bajar);
				nodo.removeEventListener('pointermove', moverPano);
				nodo.removeEventListener('pointerup', soltar);
				nodo.removeEventListener('pointercancel', soltar);
				nodo.removeEventListener('click', tragarClick, true);
				deriva.destroy();
			}
		};
	}

	// Propósito: actualiza optimista y persiste al soltar con throttle de 500 ms.
	// Guarda siempre encajado a la celda (el papel ya suelta encajado; acá se refuerza).
	async function mover(id: string, x: number, y: number) {
		const q = { x: encajarGrid(x), y: encajarGrid(y) };
		if (!pendientes.has(id)) pendientesPrevias.set(id, pos.get(id) ?? null);
		pos = new Map(pos).set(id, q);
		movidoLocal.set(id, Date.now());
		pendientes.set(id, q);
		const ahora = Date.now();
		if (ahora - ultimoEnvio < 500) return;
		void volcarPendientes();
	}
</script>

<svelte:window onkeydown={teclaZoom} />

<div
	class="pointer-events-none fixed inset-x-0 top-12 z-40 flex shrink-0 flex-wrap items-center justify-between gap-2 px-2"
	class:noche-panel={noche}
>
	<p
		class="pointer-events-auto bg-paper px-1 text-caption text-ink-600"
		role="status"
		aria-label={estadoVivo === 'en-vivo' ? 'Tablero en vivo' : 'Tablero reconectando'}
	>
		<span
			class="mr-1 inline-block h-2 w-2 rounded-full align-middle"
			class:bg-success={estadoVivo === 'en-vivo'}
			class:bg-caution={estadoVivo !== 'en-vivo'}
			aria-hidden="true"
		></span>{estadoVivo === 'en-vivo'
			? 'en vivo'
			: 'reconectando…'}{#if estadoVivo === 'en-vivo' && !limpio}
			· {textoPresencia(presencia)}{/if}
	</p>
	<div
		class="toolbar-feria pointer-events-auto flex max-w-full flex-wrap items-center gap-1 overflow-x-auto border border-ink-900 bg-paper px-1 py-1 shadow-sm"
		role="toolbar"
		aria-label="Vista del tablón"
	>
		<div class="relative shrink-0">
			<button
				type="button"
				class="flex min-h-[44px] cursor-pointer items-center gap-1 border border-ink-900 bg-paper px-2 py-1 text-micro font-bold shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
				aria-label={pilas.length > 0
					? `Pilas, ${pilas.length} para explorar`
					: 'Pilas: todavía no hay pilas'}
				title={pilas.length > 0
					? 'Elegí una pila para explorar'
					: 'Todavía no hay pilas: se arman cuando dos papelitos se solapan'}
				aria-expanded={selectorPilas}
				aria-haspopup="listbox"
				disabled={pilas.length === 0}
				onclick={() => (selectorPilas = !selectorPilas)}
			>
				<Layers size={14} aria-hidden="true" /> Pilas{#if pilas.length > 0}
					({pilas.length}){/if}
			</button>
			{#if selectorPilas && pilas.length > 0}
				<ul
					role="listbox"
					aria-label="Pilas del tablón"
					class="absolute top-full left-0 z-[70] mt-1 max-h-64 w-64 overflow-auto border-2 border-ink-900 bg-paper shadow-md"
				>
					{#each pilas as pila, k (clavePila(pila))}
						{@const arriba = postas.find(
							(p) => p.id === ordenVisible(pila)[ordenVisible(pila).length - 1]
						)}
						<li role="option" aria-selected={false}>
							<button
								type="button"
								class="block w-full cursor-pointer px-3 py-2 text-left hover:bg-ink-200"
								onclick={() => {
									selectorPilas = false;
									abrirExplorador(pila);
								}}
							>
								<span class="block truncate text-body font-bold text-ink-900"
									>{pila.length} acá: {arriba?.titulo ?? `pila ${k + 1}`}</span
								>
								<span class="block text-caption text-ink-600"
									>{categorias.etiquetaDe(arriba?.categoria ?? '')}</span
								>
							</button>
						</li>
					{/each}
				</ul>
			{/if}
		</div>
		<button
			type="button"
			class="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center border border-ink-900 px-2 py-1 text-micro font-bold"
			aria-label="Copiar link de esta vista"
			title="Copiar link de esta vista"
			onclick={compartirVista}
		>
			<Link2 size={15} aria-hidden="true" />
		</button>
		{#if !limpio}
			<button
				type="button"
				class="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1 border border-ink-900 px-2 py-1 text-micro font-bold"
				aria-label={noVistos > 0 ? `Actividad, ${noVistos} avisos sin ver` : 'Actividad'}
				title="Actividad"
				onclick={() => {
					actividadAbierta = !actividadAbierta;
					if (actividadAbierta) noVistos = 0;
				}}
			>
				<Bell size={15} aria-hidden="true" />{#if noVistos > 0}
					{noVistos}{/if}
			</button>
		{/if}
		<label class="sr-only" for="buscar-tablero">Buscar en el tablero</label>
		<input
			id="buscar-tablero"
			type="search"
			bind:value={busqueda}
			onkeydown={teclaBusqueda}
			placeholder="Buscar en el tablero…"
			aria-label="Buscar en el tablero por título, cuerpo o autor"
			class="w-40 border border-ink-900 bg-paper px-2 py-1 text-caption text-ink-900 placeholder:text-ink-600"
		/>
		{#if busqueda.trim()}
			<span class="px-1 text-caption text-ink-900" role="status" aria-live="polite">
				{halladas.length === 0
					? 'sin coincidencias'
					: `${indiceBusqueda + 1} de ${halladas.length}`}
			</span>
			<button
				type="button"
				class="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center border border-ink-900 px-2 py-1 text-micro font-bold"
				aria-label="Coincidencia anterior (Shift+Enter)"
				title="Anterior (Shift+Enter)"
				onclick={() => irBusqueda(-1)}
			>
				<ChevronLeft size={15} aria-hidden="true" />
			</button>
			<button
				type="button"
				class="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center border border-ink-900 px-2 py-1 text-micro font-bold"
				aria-label="Coincidencia siguiente (Enter)"
				title="Siguiente (Enter)"
				onclick={() => irBusqueda(1)}
			>
				<ChevronRight size={15} aria-hidden="true" />
			</button>
			<button
				type="button"
				class="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center border border-ink-900 px-2 py-1 text-micro font-bold"
				aria-label="Limpiar la búsqueda"
				onclick={limpiarBusqueda}
			>
				<X size={15} aria-hidden="true" />
			</button>
		{/if}
		<details class="shrink-0 sm:hidden">
			<summary class="cursor-pointer border border-ink-900 px-2 py-1 text-micro font-bold"
				>Vista</summary
			>
			<div
				class="fixed top-28 right-2 z-50 flex flex-col gap-1 border-2 border-ink-900 bg-paper p-2 shadow-md"
			>
				<button
					type="button"
					class="flex min-h-[44px] cursor-pointer items-center border border-ink-900 px-2 py-1 text-micro font-bold"
					aria-label="Achicar el tablón"
					onclick={() => (zoom = acotarZoom(zoom - ZOOM.paso))}>− Achicar</button
				>
				<button
					type="button"
					class="flex min-h-[44px] cursor-pointer items-center border border-ink-900 px-2 py-1 text-micro font-bold"
					aria-label="Agrandar el tablón"
					onclick={() => (zoom = acotarZoom(zoom + ZOOM.paso))}>+ Agrandar</button
				>
				<button
					type="button"
					class="flex min-h-[44px] cursor-pointer items-center gap-1 border border-ink-900 px-2 py-1 text-micro font-bold"
					aria-label={noche ? 'Pasar el tablón a modo día' : 'Pasar el tablón a modo noche'}
					aria-pressed={noche}
					onclick={alternarNoche}
					>{#if noche}<Sun size={14} aria-hidden="true" /> Día{:else}<Moon
							size={14}
							aria-hidden="true"
						/> Noche{/if}</button
				>
				<button
					type="button"
					class="flex min-h-[44px] cursor-pointer items-center gap-1 border border-ink-900 px-2 py-1 text-micro font-bold"
					aria-label={esCompleta
						? 'Salir de la pantalla completa'
						: 'Ver el tablón en pantalla completa'}
					aria-pressed={esCompleta}
					onclick={alternarCompleta}
					>{#if esCompleta}<Minimize size={14} aria-hidden="true" /> Salir{:else}<Maximize
							size={14}
							aria-hidden="true"
						/> Completa{/if}</button
				>
			</div>
		</details>
		{#if !limpio}
			<button
				type="button"
				class="hidden min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center border border-ink-900 px-2 py-1 text-micro font-bold sm:flex"
				aria-label="Achicar el tablón"
				onclick={() => (zoom = acotarZoom(zoom - ZOOM.paso))}
			>
				−
			</button>
			<button
				type="button"
				class="hidden min-h-[44px] cursor-pointer items-center border border-ink-900 px-2 py-1 text-micro font-bold sm:flex"
				aria-label="Restablecer el zoom al 100%"
				title="Restablecer el zoom"
				onclick={() => (zoom = 1)}
			>
				{Math.round(zoom * 100)}%
			</button>
			<button
				type="button"
				class="hidden min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center border border-ink-900 px-2 py-1 text-micro font-bold sm:flex"
				aria-label="Agrandar el tablón"
				onclick={() => (zoom = acotarZoom(zoom + ZOOM.paso))}
			>
				+
			</button>
			<button
				type="button"
				class="hidden min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center border border-ink-900 px-2 py-1 text-micro font-bold sm:flex"
				aria-label={noche ? 'Pasar el tablón a modo día' : 'Pasar el tablón a modo noche'}
				aria-pressed={noche}
				title="Modo noche del tablón"
				onclick={alternarNoche}
			>
				{#if noche}<Sun size={15} aria-hidden="true" />{:else}<Moon
						size={15}
						aria-hidden="true"
					/>{/if}
			</button>
		{/if}
		<button
			type="button"
			class="hidden min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center border border-ink-900 px-2 py-1 text-micro font-bold sm:flex"
			aria-label={esCompleta
				? 'Salir de la pantalla completa'
				: 'Ver el tablón en pantalla completa'}
			aria-pressed={esCompleta}
			title="Pantalla completa del paño (Esc para salir)"
			onclick={alternarCompleta}
		>
			{#if esCompleta}<Minimize size={15} aria-hidden="true" />{:else}<Maximize
					size={15}
					aria-hidden="true"
				/>{/if}
		</button>
	</div>
</div>
<div
	bind:this={contenedor}
	class="marco-madera relative min-h-0 flex-1 cursor-grab overflow-hidden"
	class:noche
	class:completa={esCompleta}
	aria-label="Tablero de papelitos arrastrables. Solo el arrastre del fondo o el teclado mueven la cámara: Ctrl más rueda o teclas más, menos y cero para el zoom. La rueda sola no mueve la cámara. En táctil: un dedo en el fondo panea, pellizco acerca o aleja, un dedo sobre el papel lo arrastra"
	title="Solo el arrastre del fondo o el teclado mueven la cámara; la rueda sola no hace nada"
	use:ruedaHorizontal
	use:paneoFondo
>
	<!-- Grilla infinita: sigue a la cámara vía background-position (mundo sin límites). -->
	<div
		class="grilla-infinita absolute inset-0"
		aria-hidden="true"
		style="background-position: {(-camX * zoom) % 40}px {(-camY * zoom) %
			40}px; background-size: {40 * zoom}px {40 * zoom}px;"
	></div>
	<div
		bind:this={pano}
		class="pano-corcho textura-kraft zoom-pano absolute top-1/2 left-1/2"
		role="group"
		aria-label="Paño del tablón: click derecho para publicar acá"
		style="width: 0; height: 0; overflow: visible; transform: translate({-camX * zoom}px, {-camY *
			zoom}px) scale({zoom}); transform-origin: 0 0;"
		oncontextmenu={contextoFondo}
	>
		{#each visibles as p (p.id)}
			{@const i = postas.findIndex((q) => q.id === p.id)}
			{@const pila = pilaDe(p.id)}
			{@const tope = pila.length >= 2 && esTope(p.id)}
			{@const debajo = tope ? pila.length - 1 : 0}
			{@const gorda = pila.length > TOPE_PILA}
			{@const off = desfase(p.id)}
			{#if !enBurbuja(p.id)}
				<PostaFlip
					posta={p}
					ancho={anchoPapel(p.categoria)}
					x={(pos.get(p.id)?.x ?? posicionInicial(i).x) +
						off.dx +
						(peek === p.id ? anchoPapel(p.categoria) + 40 : 0)}
					y={(pos.get(p.id)?.y ?? posicionInicial(i).y) + off.dy}
					z={zDe(p.id)}
					fajo={gorda || debajo >= 2}
					ajena={viajando.has(p.id)}
					fantasma={esFantasma(p.id)}
					resalta={resaltada === p.id || (busqueda.trim() ? coincide(p, busqueda) : false)}
					alfiler={tope}
					onfrente={alFrente}
					onarrastre={avisoArrastre}
					hermanos={postas
						.filter((q) => q.id !== p.id)
						.map((q) => {
							// Cajas reales: posición actual + alto medido (fallback
							// honesto 300 si aún no se midió el nodo).
							const qp =
								pos.get(q.id) ??
								posicionInicial(
									postas.findIndex((r) => r.id === q.id),
									q.id
								);
							return {
								x: qp.x,
								y: qp.y,
								w: anchoPapel(q.categoria),
								h: altos.get(q.id) ?? PAPEL_H_FALLBACK
							};
						})}
					onmover={mover}
					{onchange}
				/>
				{#if tope && nivel !== 'burbuja'}
					{@const qp = pos.get(p.id) ?? posicionInicial(i)}
					<div
						class="absolute flex flex-col items-start gap-1"
						style="left: {qp.x + 8}px; top: {qp.y + 8}px; z-index: {zDe(p.id) + 40};"
						role="group"
						aria-label="Pila de {pila.length} papelitos, arriba {p.titulo}"
					>
						<button
							type="button"
							class="flex min-h-[44px] cursor-pointer items-center border-2 border-ink-900 bg-caution px-3 py-1 text-body font-black shadow-md"
							aria-label="+{debajo} debajo de {p.titulo}. Tocá para abrir el explorador de la pila; mantené pulsado para espiar la de arriba"
							title="+{debajo} debajo — tocá para abrir el explorador, mantené para espiar"
							onclick={() => {
								if (peek !== null) {
									soltarPeek();
									return;
								}
								abrirExplorador(pila);
							}}
							onpointerdown={() => empezarPeek(p.id)}
							onpointerup={soltarPeek}
							onpointerleave={soltarPeek}
							onpointercancel={soltarPeek}
						>
							+{debajo} debajo
						</button>
						{#if gorda}
							<button
								type="button"
								class="flex min-h-[44px] cursor-pointer items-center gap-1 border border-ink-900 bg-paper px-2 py-0.5 text-caption font-bold"
								aria-label="Desparramar la pila de {pila.length} en abanico"
								title="Desparrama en abanico. Solo tus papelitos se guardan; los ajenos se mueven solo en tu vista y vuelven al recargar"
								onclick={() => desparramar(pila)}
							>
								<Shuffle size={13} aria-hidden="true" /> Desparramar
							</button>
						{/if}
					</div>
				{/if}
			{/if}
		{/each}
		{#if nivel === 'burbuja'}
			{#each burbujas as g (g.join('|'))}
				{@const c = centroBurbuja(g)}
				{@const cat = catBurbuja(g)}
				<button
					type="button"
					class="absolute flex h-16 w-16 cursor-pointer items-center justify-center rounded-full border-4 border-ink-900 bg-paper text-body font-black shadow-md"
					style="left: {c.x}px; top: {c.y}px; {cat
						? `border-color: ${categorias.acentoDe(cat)};`
						: ''}"
					aria-label="{g.length} postas acá, acercar"
					title="{g.length} postas acá — tocá para acercar"
					onclick={() => acercarBurbuja(g)}
				>
					● {g.length}
				</button>
			{/each}
		{/if}
	</div>
	<!-- Explorador de pila: panel lateral fijo sobre el mapa, sin salir de /tablero -->
	{#if explorador}
		{@const pilaAbierta = explorador}
		<PilaExplorador
			postas={pilaAbierta.map((id) => postas.find((p) => p.id === id)).filter((p) => p != null)}
			onclose={cerrarExplorador}
			{onchange}
			onciclar={() => ciclarPila([...pilaAbierta])}
		/>
	{/if}
	<!-- Minimapa cenital fijo: mundo -100000–100000 + viewport de cámara -->
	{#if !limpio}
		<button
			type="button"
			class="minimapa-flotante fixed bottom-3 left-3 z-40 h-20 w-32 cursor-pointer border-2 border-ink-900 bg-paper shadow-md"
			class:minimapa-noche={noche}
			aria-label="Minimapa del tablón: tocá para saltar la cámara ahí"
			title="Minimapa: tocá para saltar"
			onclick={saltarMinimap}
		>
			{#each postas as p, i (p.id)}
				{@const q = pos.get(p.id) ?? posicionInicial(i)}
				<span
					class="absolute h-1.5 w-1.5 rounded-full bg-brand"
					aria-hidden="true"
					style="left: {((q.x + 100000) / 200000) * 100}%; top: {((q.y + 100000) / 200000) * 100}%;"
				></span>
			{/each}
			<span
				class="absolute border border-danger"
				aria-hidden="true"
				style="left: {((vista.l + 100000) / 200000) * 100}%; top: {((vista.t + 100000) / 200000) *
					100}%; width: {Math.min(100, (vista.w / 200000) * 100)}%; height: {Math.min(
					100,
					(vista.h / 200000) * 100
				)}%;"
			></span>
		</button>
	{/if}
	<!-- Lista accesible: panel fijo colapsable abajo-derecha, no se mueve con la cámara -->
	<details
		class="fixed right-3 bottom-3 z-40 max-w-xs border-2 border-ink-900 bg-paper shadow-md"
		class:noche-panel={noche}
	>
		<summary class="cursor-pointer px-3 py-1.5 text-body font-semibold underline hover:text-brand">
			Ver como lista
		</summary>
		<section aria-label="Alternativa en lista">
			<h2 class="sr-only">Todas en lista</h2>
			<ul class="max-h-64 list-disc overflow-auto py-2 pr-3 pl-7">
				{#each postas as p (p.id)}
					<li><a href="/postas/{p.id}" class="underline hover:text-brand">{p.titulo}</a></li>
				{/each}
			</ul>
		</section>
	</details>
</div>
<!-- Tour de bienvenida: overlay de 3 pasos, primera visita, Escape cierra -->
{#if tour >= 0}
	<div
		bind:this={tourRef}
		role="dialog"
		aria-modal="true"
		aria-label="Bienvenida al tablón, paso {tour + 1} de 3"
		tabindex="-1"
		onkeydown={teclaTour}
		class="tour-paso absolute top-16 left-1/2 z-[70] w-max max-w-[90%] -translate-x-1/2 border-2 border-ink-900 bg-paper px-4 py-3 shadow-md"
		class:noche-panel={noche}
	>
		<p class="text-body font-bold">{PASOS_TOUR[tour]}</p>
		<p class="mt-1 text-caption text-ink-600">Paso {tour + 1} de 3</p>
		<div class="mt-2 flex gap-2">
			{#if tour > 0}
				<button
					type="button"
					class="flex min-h-[44px] cursor-pointer items-center border border-ink-900 bg-paper px-2 py-1 text-caption font-bold"
					onclick={() => (tour -= 1)}
				>
					Atrás
				</button>
			{/if}
			{#if tour < 2}
				<button
					type="button"
					class="flex min-h-[44px] cursor-pointer items-center border border-ink-900 bg-brand px-2 py-1 text-caption font-bold text-paper"
					onclick={() => (tour += 1)}
				>
					Siguiente
				</button>
			{:else}
				<button
					type="button"
					class="flex min-h-[44px] cursor-pointer items-center border border-ink-900 bg-brand px-2 py-1 text-caption font-bold text-paper"
					onclick={cerrarTour}
				>
					¡A pegar!
				</button>
			{/if}
			<button
				type="button"
				class="flex min-h-[44px] cursor-pointer items-center px-2 py-1 text-caption underline"
				onclick={cerrarTour}
			>
				Omitir
			</button>
		</div>
	</div>
{/if}
<!-- Actividad reciente: panel fijo colapsable a la derecha (la campanita lo abre y resetea avisos) -->
{#if actividadAbierta && !limpio}
	<section
		aria-label="Actividad reciente del tablero"
		class="panel-actividad panel-feria fixed top-28 right-3 z-40 max-h-72 w-72 overflow-auto border border-ink-300 bg-paper px-3 py-2"
		class:noche-panel={noche}
	>
		<h2 class="text-body font-bold">Actividad</h2>
		{#if actividad.length === 0}
			<p class="mt-1 text-caption text-ink-600">Todavía no hubo movimientos en vivo.</p>
		{:else}
			<ul class="mt-1 list-disc pl-5">
				{#each actividad as a (a.cuando + a.texto)}
					<li>{a.texto} · {haceRelativo(new Date(a.cuando).toISOString())}</li>
				{/each}
			</ul>
		{/if}
	</section>
{/if}

<style>
	.tour-paso {
		animation: tour-entrar var(--duration-slow) var(--ease-out);
	}
	@media (prefers-reduced-motion: reduce) {
		.tour-paso {
			animation: none;
		}
	}
	@keyframes tour-entrar {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}
	/* Marco de madera sobrio: borde grueso en gradiente marrón.
	 * Gestos táctiles (sin librerías, no probados en hardware real):
	 * un dedo en el FONDO panea (paneoFondo por pointer events), pellizco
	 * con dos dedos hace zoom (pinza en ruedaHorizontal), un dedo sobre el
	 * papel lo arrastra (PostaFlip, .papel-drag ya es touch-none).
	 * `touch-action: none` acá es a propósito: el contenedor consume los
	 * gestos para el paño; la página se scrollea desde fuera del tablón. */
	.marco-madera {
		border: 14px solid var(--color-marco);
		border-image: linear-gradient(135deg, #7a5a36 0%, #4e3520 50%, #6d4f30 100%) 1;
		box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.35);
		touch-action: none;
		/* Sin barra visible: el paneo va por arrastre y rueda con drift. */
		scrollbar-width: none;
	}
	.marco-madera::-webkit-scrollbar {
		display: none;
	}
	/* En pantalla completa el marco llena la pantalla. */
	.marco-madera.completa {
		border-width: 8px;
	}
	/* Paño de corcho más visible: kraft de base + punteado de corcho + vetas de madera. */
	.pano-corcho {
		background-color: var(--color-corcho);
		background-image:
			radial-gradient(rgb(90 60 25 / 0.22) 1px, transparent 1.4px),
			radial-gradient(rgb(255 240 210 / 0.25) 1px, transparent 1.4px),
			repeating-linear-gradient(
				93deg,
				transparent 0 46px,
				rgb(110 75 35 / 0.08) 46px 48px,
				transparent 48px 96px
			),
			repeating-linear-gradient(0deg, transparent 0 3px, rgb(120 85 40 / 0.06) 3px 4px);
		background-size:
			14px 14px,
			18px 18px,
			auto,
			auto;
	}
	/* Grilla infinita del mundo: corcho feria (kraft + vetas + viñeta
	   cálida) que sigue a la cámara — el offset viaja por
	   background-position inline y el tamaño por zoom. */
	.grilla-infinita {
		background-color: var(--color-corcho);
		background-image:
			radial-gradient(rgb(90 60 25 / 0.22) 1px, transparent 1.4px),
			radial-gradient(rgb(255 240 210 / 0.25) 1px, transparent 1.4px),
			repeating-linear-gradient(
				93deg,
				transparent 0 46px,
				rgb(110 75 35 / 0.08) 46px 48px,
				transparent 48px 96px
			),
			linear-gradient(rgb(120 85 40 / 0.14) 1px, transparent 1px),
			linear-gradient(90deg, rgb(120 85 40 / 0.14) 1px, transparent 1px),
			radial-gradient(ellipse at center, transparent 55%, rgb(93 65 38 / 0.35) 100%);
		pointer-events: none;
	}
	/* Noche: el fondo infinito, la grilla y los papeles se apagan con luz cálida. */
	.marco-madera.noche .grilla-infinita {
		background-color: #3a2d1d;
		background-image:
			radial-gradient(rgb(255 200 120 / 0.12) 1px, transparent 1.6px),
			radial-gradient(rgb(0 0 0 / 0.35) 1px, transparent 1.4px),
			repeating-linear-gradient(
				93deg,
				transparent 0 46px,
				rgb(0 0 0 / 0.2) 46px 48px,
				transparent 48px 96px
			),
			linear-gradient(rgb(255 200 120 / 0.1) 1px, transparent 1px),
			linear-gradient(90deg, rgb(255 200 120 / 0.1) 1px, transparent 1px),
			radial-gradient(ellipse at center, transparent 50%, rgb(0 0 0 / 0.5) 100%);
	}
	/* Noche en los paneles del HUD (viven fuera del marco, llevan la marca). */
	.noche-panel {
		background-color: var(--color-noche-panel);
		color: var(--color-noche-texto);
		border-color: var(--color-noche-borde);
	}
	.noche-panel input[type='search'] {
		background-color: var(--color-noche-input);
		color: var(--color-noche-texto);
		border-color: var(--color-noche-borde);
	}
	.noche-panel button {
		border-color: var(--color-noche-borde);
	}
	.minimapa-flotante {
		background-color: var(--color-paper);
	}
	.minimapa-noche {
		background-color: var(--color-noche-panel);
	}
	/* Zoom de cámara: transición suave con token base, instantáneo con reduced-motion. */
	.zoom-pano {
		transition: transform var(--duration-base) var(--ease-out);
	}
	@media (prefers-reduced-motion: reduce) {
		.zoom-pano {
			transition: none;
		}
	}
	/* Modo noche del tablón: corcho nocturno con luz cálida (tokens locales). */
	.marco-madera.noche {
		--noche-pano: #4a3a26;
		--noche-luz: rgb(255 200 120 / 0.12);
		border-image: linear-gradient(135deg, #2e2318 0%, #191209 50%, #2a1f14 100%) 1;
	}
	.marco-madera.noche .pano-corcho {
		background-color: var(--noche-pano);
		background-image:
			radial-gradient(var(--noche-luz) 1px, transparent 1.6px),
			radial-gradient(rgb(0 0 0 / 0.35) 1px, transparent 1.4px),
			repeating-linear-gradient(
				93deg,
				transparent 0 46px,
				rgb(0 0 0 / 0.2) 46px 48px,
				transparent 48px 96px
			);
	}
	.marco-madera.noche .explorador {
		background-color: var(--color-noche-panel);
		color: var(--color-noche-texto);
		border-color: var(--color-noche-borde);
	}
	.marco-madera.noche .explorador input[type='search'] {
		background-color: var(--color-noche-input);
		color: var(--color-noche-texto);
	}
	/* Toolbar feria: aire propio, scroll horizontal en móvil. */
	.toolbar-feria {
		scrollbar-width: thin;
		-webkit-overflow-scrolling: touch;
	}
	.toolbar-feria > button,
	.toolbar-feria > div > button {
		flex-shrink: 0;
	}
	.toolbar-feria input[type='search'] {
		min-width: 8rem;
	}
	/* Paneles sobre el paño: superficie sólida (sin translucidez) para
	 * legibilidad sobre los papelitos (R44); estética feria coherente. */
	.panel-feria {
		border: 2px solid var(--color-ink-900);
		background: var(--color-paper);
		box-shadow: var(--shadow-md);
	}
	.marco-madera.noche ~ .panel-actividad,
	.marco-madera.noche .panel-flotante {
		color-scheme: light;
	}
	@media (max-width: 480px) {
		.toolbar-feria {
			max-width: 100%;
			padding-bottom: 2px;
		}
		/* Explorador y minimapa a ancho completo usable en 390px. */
		.minimapa-flotante {
			display: none;
		}
	}
</style>
