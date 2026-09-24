<script lang="ts">
	/**
	 * @component FlagPais
	 * @description Bandera de país por ISO-2 con emoji nativo (sin deps).
	 *              Solo se muestra si el país es conocido; sin país
	 *              verificable no se inventa bandera.
	 *
	 * @prop {string} country - ISO-2 en mayúsculas (ej. `AR`).
	 * @prop {string} label - Nombre para el aria-label (ej. `Argentina`).
	 */

	interface Props {
		/** ISO-2 en mayúsculas. */
		country: string;
		/** Nombre del país para accesibilidad. */
		label?: string;
	}

	let { country, label }: Props = $props();

	/** Convierte ISO-2 a emoji de bandera con regionales (sin dependencias). */
	function aBandera(iso: string): string {
		const base = 0x1f1e6;
		return [...iso.toUpperCase()]
			.map((c) => String.fromCodePoint(base + c.charCodeAt(0) - 65))
			.join('');
	}

	// Propósito: emoji derivado del ISO; inválido (no A-Z, largo ≠2) → sin bandera.
	let bandera = $derived(
		/^[A-Za-z]{2}$/.test(country) ? aBandera(country) : null
	);
</script>

{#if bandera}
	<span role="img" aria-label={label ?? country}>{bandera}</span>
{/if}
