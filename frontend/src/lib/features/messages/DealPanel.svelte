<!--
  @component DealPanel
  @description Sidebar "Lo acordado": terminos mediados por la IA del chat
               (precio, lugar con link a Maps, fecha/hora). Solo lectura.
-->
<script lang="ts">
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import { formatearPrecio } from '$lib/domain/post';
	/** Términos del acuerdo tal cual los devuelve GET /conversaciones/:id/acuerdo. */
	export type DealTerms = {
		precio_final?: string | null;
		moneda?: string | null;
		lugar?: string | null;
		fecha_hora?: string | null;
	}

	type Props = {
		terms: DealTerms;
		open: boolean;
		onclose: () => void;
	}

	const { terms, open, onclose }: Props = $props();

	/** Link de Maps para un lugar en texto libre. */
	const mapsUrl = (place: string): string => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;

	/** Mapa embebido sin clave (vista interactiva del punto de encuentro). */
	const mapsEmbed = (place: string): string =>
		`https://maps.google.com/maps?q=${encodeURIComponent(place)}&z=15&output=embed`;


	const empty = $derived(!terms.precio_final && !terms.lugar && !terms.fecha_hora);
</script>

<aside aria-label="Lo acordado" class="min-h-0 w-56 shrink-0 flex-col gap-3 overflow-y-auto border-r border-ink-200 bg-paper px-3 py-3" class:hidden={!open} class:md:flex={true}>
	<div class="flex items-center justify-between">
		<p class="font-bold text-body">Lo acordado</p>
		<button type="button" class="inline-flex min-h-[44px] min-w-[44px] items-center justify-center" aria-label="Ocultar lo acordado" onclick={onclose}><Icon name="X" /></button>
	</div>
	{#if empty}
		<p class="text-body text-ink-600">Todavía no hay nada cerrado. Cuando acuerden precio, lugar o fecha aparece acá solo.</p>
	{:else}
		<dl class="flex flex-col gap-3">
			{#if terms.precio_final}
				<div>
					<dt class="text-caption text-ink-600">Precio</dt>
					<dd class="font-bold text-title">{formatearPrecio(terms.precio_final, terms.moneda ?? null)}</dd>
				</div>
			{/if}
			{#if terms.lugar}
				<div>
					<dt class="text-caption text-ink-600">Lugar</dt>
					<dd class="text-body"><a class="underline" href={mapsUrl(terms.lugar)} target="_blank" rel="noopener noreferrer">{terms.lugar} (mapa)</a></dd>
					<iframe
						title="Mapa de {terms.lugar}"
						src={mapsEmbed(terms.lugar)}
						class="mt-2 h-44 w-full border border-ink-200"
						loading="lazy"
						referrerpolicy="no-referrer-when-downgrade"
					></iframe>
				</div>
			{/if}
			{#if terms.fecha_hora}
				<div>
					<dt class="text-caption text-ink-600">Fecha y hora</dt>
					<dd class="text-body">{terms.fecha_hora}</dd>
				</div>
			{/if}
		</dl>
	{/if}
	<p class="mt-auto text-micro text-ink-600">Lo anota la IA del chat. Si está mal, sigan hablando y se corrige solo.</p>
</aside>
