<script lang="ts">
	/**
	 * @component TableroPapelitos
	 * @description Paño horizontal de papelitos arrastrables (PostaFlip) con
	 *              siembra en abanico, persistencia con throttle y rueda
	 *              vertical→lateral. Más lista accesible con links a /postas.
	 * @prop {Posta[]} postas - Lista ya filtrada/ordenada a mostrar.
	 * @prop {() => void} [onchange] - Tras resolver/borrar/reservar (recarga el dueño).
	 */

	import { onMount } from 'svelte';
	import type { Posta } from '$lib/domain/posta';
	import { anchoPano, posicionGrilla, posicionInicial } from '$lib/features/postas/tablero';
	import { postasApi } from '$lib/features/postas/api';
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

	onMount(() => sembrar());

	$effect(() => {
		sembrar();
	});

	/** Siembra posiciones en abanico para las que llegan con NULL. */
	function sembrar() {
		const m = new Map(pos);
		postas.forEach((p, i) => {
			if (!m.has(p.id)) {
				m.set(p.id, p.pos_x != null && p.pos_y != null ? { x: p.pos_x, y: p.pos_y } : posicionInicial(i));
			}
		});
		pos = m;
	}

	/** Rueda vertical → scroll lateral (con Shift ya lo hace el navegador). */
	function ruedaHorizontal(nodo: HTMLElement): { destroy(): void } {
		const girar = (e: WheelEvent) => {
			if (e.shiftKey || e.deltaY === 0) return;
			const max = nodo.scrollWidth - nodo.clientWidth;
			if (max <= 0) return;
			const antes = nodo.scrollLeft;
			nodo.scrollLeft += e.deltaY;
			if (nodo.scrollLeft !== antes) e.preventDefault();
		};
		nodo.addEventListener('wheel', girar, { passive: false });
		return { destroy: () => nodo.removeEventListener('wheel', girar) };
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
	async function mover(id: string, x: number, y: number) {
		pos = new Map(pos).set(id, { x, y });
		pendientes.set(id, { x, y });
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

<div class="mb-3 flex justify-end">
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
			<PostaFlip
				posta={p}
				x={pos.get(p.id)?.x ?? posicionInicial(i).x}
				y={pos.get(p.id)?.y ?? posicionInicial(i).y}
				hermanos={postas
					.filter((q) => q.id !== p.id)
					.map((q, j) => {
						const qp = pos.get(q.id) ?? posicionInicial(j);
						return { x: qp.x, y: qp.y, w: 320, h: 300 };
					})}
				onmover={mover}
				{onchange}
			/>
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
