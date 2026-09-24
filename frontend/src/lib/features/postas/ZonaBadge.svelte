<script lang="ts">
	/**
	 * @component ZonaBadge
	 * @description Insignia de zona: si el code está en el catálogo de
	 *              /zonas muestra el code con tooltip del nombre largo más
	 *              dos mini banderas (Argentina y Tucumán, SVG inline de
	 *              16×11); si es texto libre lo muestra tal cual sin banderas.
	 *
	 * @prop {string | null} zone - Code de catálogo o texto libre (null = sin zona).
	 */

	import { onMount } from 'svelte';
	import { zonas } from '$lib/stores/zonas.svelte';

	interface Props {
		/** Code de catálogo o texto libre; null muestra «Sin zona». */
		zone: string | null;
	}

	let { zone }: Props = $props();

	// Propósito: cargar el catálogo fuera del render (load-once con dedupe).
	onMount(() => zonas.load());

	/** Code de catálogo si `zone` es code o nombre conocido; null si es texto libre. */
	let code = $derived(zone ? zonas.codigoDe(zone) : null);
	/** Nombre largo del catálogo para el code. */
	let nombre = $derived(code ? zonas.nombreDe(code) : null);
</script>

{#if !zone}
	<span class="text-caption text-ink-600">Sin zona</span>
{:else if code && nombre}
	<span class="inline-flex items-center gap-1.5" title={nombre} aria-label={`Zona ${code}, ${nombre}`}>
		<svg width="16" height="11" viewBox="0 0 16 11" aria-hidden="true" class="shrink-0 border border-ink-200">
			<rect width="16" height="11" fill="#fff" />
			<rect width="16" height="3.7" fill="#74acdf" />
			<rect y="7.3" width="16" height="3.7" fill="#74acdf" />
		</svg>
		<svg width="16" height="11" viewBox="0 0 16 11" aria-hidden="true" class="shrink-0 border border-ink-200">
			<rect width="16" height="11" fill="#fff" />
			<rect width="16" height="3.2" fill="#8fc3e8" />
			<rect y="7.8" width="16" height="3.2" fill="#8fc3e8" />
		</svg>
		<span class="font-medium text-ink-900">{code}</span>
	</span>
{:else}
	<span class="truncate text-ink-600">{zone}</span>
{/if}
