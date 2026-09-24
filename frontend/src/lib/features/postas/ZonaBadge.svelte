<script lang="ts">
	/**
	 * @component ZonaBadge
	 * @description Insignia de zona: si el code está en el catálogo muestra
	 *              UNA bandera de país (FlagPais por ISO) + code con tooltip
	 *              del nombre largo; si es texto libre lo muestra tal cual
	 *              sin bandera (sin polígono no hay país verificable).
	 *
	 * @prop {string | null} zone - Code de catálogo o texto libre (null = sin zona).
	 */

	import { onMount } from 'svelte';
	import { zonas } from '$lib/stores/zonas.svelte';
	import FlagPais from '$lib/features/postas/FlagPais.svelte';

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
	/** País ISO-2 del catálogo para el code. */
	let pais = $derived(code ? zonas.paisDe(code) : null);
</script>

{#if !zone}
	<span class="text-caption text-ink-600">Sin zona</span>
{:else if code && nombre}
	<span
		class="inline-flex items-center gap-1.5"
		title={nombre}
		aria-label={`Zona ${code}, ${nombre}`}
	>
		{#if pais}
			<FlagPais country={pais} label={nombre} />
		{/if}
		<span class="font-medium text-ink-900">{code}</span>
	</span>
{:else}
	<span class="truncate text-ink-600">{zone}</span>
{/if}
