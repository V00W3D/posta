<script lang="ts">
	/**
	 * @component TableroPapelitos
	 * @description Paño horizontal de papelitos arrastrables (PostaFlip) con
	 *              siembra en abanico, persistencia con throttle y rueda
	 *              vertical→lateral. Más lista accesible con links a /postas.
	 * @prop {Posta[]} postas - Lista ya filtrada/ordenada a mostrar.
	 * @prop {() => void} [onchange] - Tras resolver/borrar/reservar (recarga el dueño).
	 */

	import { onDestroy, onMount, untrack } from 'svelte';
	import type { Posta } from '$lib/domain/posta';
	import { anchoPano, encajarGrid, posicionGrilla, posicionInicial, seSolapan } from '$lib/features/postas/tablero';
	import { postasApi } from '$lib/features/postas/api';
	import { suscribirTablero, type EstadoVivo } from '$lib/features/postas/vivo';
	import { toast } from '$lib/stores/toast.svelte';
	import PostaFlip from '$lib/features/postas/PostaFlip.svelte';

	interface Props {
		postas: Posta[];
		onchange?: () => void;
	}

	let { postas, onchange }: Props = $props();

	let pos = $state(new Map<string, { x: number; y: number }>());
	let ultimoEnvio = 0;
	let pendientes = new Map<string, { x: number; y: number }>();
	let ancho = $derived(anchoPano(postas.length));
	// Último movimiento local por papel: si un evento remoto llega dentro de
	// la ventana, el vecino lo está arrastrando acá y no se pisa.
	let movidoLocal = new Map<string, number>();
	let estadoVivo = $state<EstadoVivo>('reconectando');
	let ultimaRecarga = 0;
	let cortarVivo: (() => void) | null = null;
	// Orden local: el último tocado queda arriba (z local, sin persistir).
	let frente = $state<string[]>([]);

	/** Cajas actuales para detectar solapes (insignia de pila). */
	function cajaDe(id: string, i: number): { x: number; y: number; w: number; h: number } {
		const q = pos.get(id) ?? posicionInicial(i);
		return { x: q.x, y: q.y, w: 320, h: 300 };
	}

	function zDe(id: string): number {
		const i = frente.indexOf(id);
		return i < 0 ? 0 : i + 1;
	}

	// Propósito: trae el papel al frente rotando el z local (sin persistir).
	function alFrente(id: string) {
		frente = [...frente.filter((f) => f !== id), id];
	}

	onMount(() => {
		sembrar();
		try {
			cortarVivo = suscribirTablero(alRecibirEvento, (e) => (estadoVivo = e));
		} catch {
			// Sin WS el tablero sigue como hoy (fallback silencioso).
		}
	});
	onDestroy(() => cortarVivo?.());

	/** Aplica un evento remoto: movida ajusta pos, el resto recarga (throttle 1s). */
	function alRecibirEvento(ev: { tipo: string; id: string; x?: number; y?: number }) {
		if (ev.tipo === 'movida' && typeof ev.x === 'number' && typeof ev.y === 'number') {
			const hace = Date.now() - (movidoLocal.get(ev.id) ?? 0);
			if (hace < 2000) return;
			pos = new Map(pos).set(ev.id, { x: encajarGrid(ev.x), y: encajarGrid(ev.y) });
			return;
		}
		if (ev.tipo === 'creada' || ev.tipo === 'resuelta' || ev.tipo === 'borrada') {
			const ahora = Date.now();
			if (ahora - ultimaRecarga < 1000) return;
			ultimaRecarga = ahora;
			onchange?.();
		}
	}

	// Depende solo de la identidad de la lista: el cuerpo corre sin
	// rastrear, porque `sembrar` lee `pos` y lo escribe (rastrearlo = loop).
	$effect(() => {
		const lista = postas;
		untrack(() => sembrarCon(lista));
	});

	/** Siembra posiciones en abanico para las que llegan con NULL. */
	function sembrar() {
		sembrarCon(postas);
	}

	function sembrarCon(lista: Posta[]) {
		const m = new Map(pos);
		lista.forEach((p, i) => {
			if (!m.has(p.id)) {
				m.set(p.id, p.pos_x != null && p.pos_y != null ? { x: encajarGrid(p.pos_x), y: encajarGrid(p.pos_y) } : posicionInicial(i));
			}
		});
		if (m.size !== pos.size) pos = m;
	}

	/** Rueda = cámara del tablero con drift (inercia); con Shift, nativo. */
	function ruedaHorizontal(nodo: HTMLElement): { destroy(): void } {
		const calma = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		let vx = 0;
		let raf = 0;
		function deriva() {
			if (Math.abs(vx) < 0.5) {
				raf = 0;
				return;
			}
			nodo.scrollLeft += vx;
			vx *= 0.94;
			raf = requestAnimationFrame(deriva);
		}
		const girar = (e: WheelEvent) => {
			if (e.shiftKey || (e.deltaY === 0 && e.deltaX === 0)) return;
			const max = nodo.scrollWidth - nodo.clientWidth;
			if (max <= 0) return;
			e.preventDefault();
			const paso = e.deltaX + e.deltaY;
			if (calma) {
				nodo.scrollLeft += paso;
				return;
			}
			vx = Math.max(-90, Math.min(90, vx + paso));
			if (!raf) raf = requestAnimationFrame(deriva);
		};
		nodo.addEventListener('wheel', girar, { passive: false });
		return {
			destroy: () => {
				nodo.removeEventListener('wheel', girar);
				if (raf) cancelAnimationFrame(raf);
			}
		};
	}

	// Propósito: reacomoda todo en grilla prolija y persiste cada posición.
	// Es reversible arrastrando, por eso va directo sin confirmación.
	async function ordenar() {
		const m = new Map(pos);
		postas.forEach((p, i) => m.set(p.id, posicionGrilla(i)));
		pos = m;
		for (const p of postas) {
			const q = pos.get(p.id)!;
			try {
				await postasApi.mover(p.id, q.x, q.y);
			} catch {
				toast.show('error', 'No se pudo guardar la posición');
			}
		}
	}

	// Propósito: actualiza optimista y persiste al soltar con throttle de 500 ms.
	// Guarda siempre encajado a la celda (el papel ya suelta encajado; acá se refuerza).
	async function mover(id: string, x: number, y: number) {
		const q = { x: encajarGrid(x), y: encajarGrid(y) };
		pos = new Map(pos).set(id, q);
		movidoLocal.set(id, Date.now());
		pendientes.set(id, q);
		const ahora = Date.now();
		if (ahora - ultimoEnvio < 500) return;
		ultimoEnvio = ahora;
		const lote = new Map(pendientes);
		pendientes.clear();
		for (const [pid, p] of lote) {
			try {
				await postasApi.mover(pid, p.x, p.y);
			} catch {
				toast.show('error', 'No se pudo guardar la posición');
			}
		}
	}
</script>

<div class="mb-3 flex items-center justify-between gap-2">
	<p
		class="text-caption text-ink-600"
		role="status"
		aria-label={estadoVivo === 'en-vivo' ? 'Tablero en vivo' : 'Tablero reconectando'}
	>
		<span
			class="mr-1 inline-block h-2 w-2 rounded-full align-middle"
			class:bg-success={estadoVivo === 'en-vivo'}
			class:bg-caution={estadoVivo !== 'en-vivo'}
			aria-hidden="true"
		></span>{estadoVivo === 'en-vivo' ? 'en vivo' : 'reconectando…'}</p>
	<button
		class="cursor-pointer border-2 border-ink-900 px-3 py-1 text-micro font-bold tracking-widest uppercase hover:-translate-y-px"
		onclick={ordenar}
	>
		Ordenar
	</button>
</div>
<div
	class="marco-madera relative overflow-x-auto"
	style="min-height: 780px"
	aria-label="Tablero de papelitos arrastrables"
	use:ruedaHorizontal
>
	<div class="pano-corcho textura-kraft relative" style="min-height: 780px; min-width: {ancho}px">
		{#each postas as p, i (p.id)}
			{@const tapados = postas.filter((q, j) => q.id !== p.id && seSolapan(cajaDe(p.id, i), cajaDe(q.id, j)) && zDe(q.id) > zDe(p.id))}
			<PostaFlip
				posta={p}
				x={pos.get(p.id)?.x ?? posicionInicial(i).x}
				y={pos.get(p.id)?.y ?? posicionInicial(i).y}
				z={zDe(p.id)}
				onfrente={alFrente}
				hermanos={postas
					.filter((q) => q.id !== p.id)
					.map((q, j) => {
						const qp = pos.get(q.id) ?? posicionInicial(j);
						return { x: qp.x, y: qp.y, w: 320, h: 300 };
					})}
				onmover={mover}
				{onchange}
			/>
			{#if tapados.length > 0}
				{@const qp = pos.get(p.id) ?? posicionInicial(i)}
				<button
					type="button"
					class="absolute cursor-pointer border border-ink-900 bg-caution px-2 py-0.5 text-micro font-bold"
					style="left: {qp.x + 8}px; top: {qp.y + 8}px; z-index: {zDe(p.id) + 40};"
					aria-label="Hay otra posta debajo de {p.titulo}. Tocá para traerla al frente"
					title="Hay otra debajo — tocá para traerla al frente"
					onclick={() => alFrente(p.id)}
				>
					+{tapados.length} acá
				</button>
			{/if}
		{/each}
	</div>
</div>
<style>
	/* Marco de madera sobrio: borde grueso en gradiente marrón. */
	.marco-madera {
		border: 14px solid #5d4126;
		border-image: linear-gradient(135deg, #7a5a36 0%, #4e3520 50%, #6d4f30 100%) 1;
		box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.35);
	}
	/* Paño de corcho más visible: kraft de base + punteado de corcho + vetas de madera. */
	.pano-corcho {
		background-color: #cfa96f;
		background-image:
			radial-gradient(rgb(90 60 25 / 0.22) 1px, transparent 1.4px),
			radial-gradient(rgb(255 240 210 / 0.25) 1px, transparent 1.4px),
			repeating-linear-gradient(93deg, transparent 0 46px, rgb(110 75 35 / 0.08) 46px 48px, transparent 48px 96px),
			repeating-linear-gradient(0deg, transparent 0 3px, rgb(120 85 40 / 0.06) 3px 4px);
		background-size:
			14px 14px,
			18px 18px,
			auto,
			auto;
	}
</style>
<!-- Alternativa lista accesible, colapsada por defecto -->
<details class="mt-6">
	<summary class="cursor-pointer text-body font-semibold underline hover:text-brand">
		Ver como lista
	</summary>
	<section aria-label="Alternativa en lista">
		<h2 class="sr-only">Todas en lista</h2>
		<ul class="mt-2 list-disc pl-5">
			{#each postas as p (p.id)}
				<li><a href="/postas/{p.id}" class="underline hover:text-brand">{p.titulo}</a></li>
			{/each}
		</ul>
	</section>
</details>
