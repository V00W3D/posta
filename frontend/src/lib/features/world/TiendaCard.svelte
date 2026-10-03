<script lang="ts">
	// TYPE: Functional
	// ROLE: Card cuadrada compacta de la vista Tienda del feed.
	// RESPONSIBILITY: Solo presentar foto, precio y título y navegar al detalle.
	// MAIN OPERATION: TiendaCard (presenta una posta de venta o servicio).
	/**
	 * @component TiendaCard
	 * @description Card cuadrada de la vista Tienda: foto aspect-square,
	 *              precio y título a una línea. Click o Enter navega al
	 *              detalle en /postas/:id.
	 * @prop {Posta} posta - Posta de venta_oferta o servicio.
	 */
	import { goto } from '$app/navigation';
	import Icono from '$lib/design-system/primitives/Icono.svelte';
	import type { Posta } from '$lib/domain/posta';

	type Props = {
		posta: Posta;
	};

	let { posta }: Props = $props();

	const ir = () => {
		void goto(`/postas/${posta.id}`);
	}
</script>

<div
	class="flex cursor-pointer flex-col overflow-hidden border border-ink-300 bg-paper-raised hover:border-brand"
	role="button"
	tabindex="0"
	aria-label={`${posta.titulo}${posta.precio ? `, ${posta.precio}` : ''}`}
	onclick={ir}
	onkeydown={(e) => {
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			ir();
		}
	}}
>
	{#if posta.foto}
		<img
			src={posta.foto}
			alt={`Foto de ${posta.titulo}`}
			loading="lazy"
			class="aspect-square w-full object-cover"
		/>
	{:else}
		<span
			aria-hidden="true"
			class="flex aspect-square w-full items-center justify-center bg-ink-200 text-ink-600"
		>
			<Icono nombre="ImageOff" tamano={24} />
		</span>
	{/if}
	<div class="flex min-w-0 flex-col gap-0.5 p-2">
		{#if posta.precio}
			<p class="truncate font-display text-body font-black text-ink-900">{posta.precio}</p>
		{/if}
		<p class="truncate text-body text-ink-700">{posta.titulo}</p>
	</div>
</div>
