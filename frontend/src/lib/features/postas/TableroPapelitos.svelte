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
	import { anchoPano, posicionInicial } from '$lib/features/postas/tablero';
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

<div
	class="relative overflow-x-auto border border-ink-200"
	style="min-height: 780px"
	aria-label="Tablero de papelitos arrastrables"
	use:ruedaHorizontal
>
	<div class="relative" style="min-height: 780px; min-width: {ancho}px">
		{#each postas as p, i (p.id)}
			<PostaFlip
				posta={p}
				x={pos.get(p.id)?.x ?? posicionInicial(i).x}
				y={pos.get(p.id)?.y ?? posicionInicial(i).y}
				onmover={mover}
				{onchange}
			/>
		{/each}
	</div>
</div>
<!-- Alternativa lista accesible -->
<section aria-label="Alternativa en lista" class="mt-6">
	<h2 class="text-body font-semibold">Todas en lista</h2>
	<ul class="mt-2 list-disc pl-5">
		{#each postas as p (p.id)}
			<li><a href="/postas/{p.id}" class="underline hover:text-brand">{p.titulo}</a></li>
		{/each}
	</ul>
</section>
