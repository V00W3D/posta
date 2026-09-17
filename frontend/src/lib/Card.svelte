<script lang="ts">
	/**
	 * @component Card
	 * @description Tarjeta de cartel legacy — pieza base original de la UI.
	 *              Preferir CartelCard.svelte para uso en producción.
	 *
	 * @prop {string} categoria - Nombre de la categoría.
	 * @prop {string} titulo - Título del cartel.
	 * @prop {string} texto - Cuerpo del cartel.
	 * @prop {string} autor - Nombre del autor.
	 * @prop {string} barrio - Barrio/zona.
	 * @prop {boolean} [conUbicacion=false] - Si tiene ubicación.
	 */

	import Badge from '$lib/design-system/primitives/Badge.svelte';
	import { MapPin } from '@lucide/svelte';

	interface Props {
		categoria: string;
		titulo: string;
		texto: string;
		autor: string;
		barrio: string;
		conUbicacion?: boolean;
	}

	let {
		categoria,
		titulo,
		texto,
		autor,
		barrio,
		conUbicacion = false
	}: Props = $props();
</script>

<article class="rounded-[var(--radius-md)] border border-ink-300 bg-paper-raised p-4 shadow-sm">
	<div class="mb-2 flex items-center justify-between">
		<Badge>{categoria}</Badge>
		{#if conUbicacion}
			<span class="flex items-center gap-1 text-caption text-ink-600">
				<MapPin size={14} />
				ver en mapa
			</span>
		{/if}
	</div>
	<h3 class="font-display text-body-lg font-semibold text-ink-900">{titulo}</h3>
	<p class="mt-1 text-body text-ink-600">{texto}</p>
	<footer class="mt-3 text-caption text-ink-600">
		{autor} · {barrio}
	</footer>
</article>
