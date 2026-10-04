<!--
TYPE: Functional
ROLE: Insignia pill neutra DIS-09 (Empresa, Grupo, Admin, Resuelta…)
RESPONSIBILITY: Etiqueta pill no interactiva con tono neutro o de estado
MAIN OPERATION: Renderiza un span pill según tono (neutra, resuelta, vence)
-->
<script lang="ts">
	/**
	 * @component Badge — Insignia DIS-09
	 * @description Etiqueta pill no interactiva («Empresa», «Grupo», «Admin»,
	 *              «Resuelta», «Vence…»). Neutra (`ink-100` / `ink-700`);
	 *              `tono="resuelta"` usa `success-soft`, `tono="vence"`
	 *              usa `warning-soft`. Sin interacción ni foco.
	 *
	 * @prop {string} tono - Variante de la insignia: neutra, resuelta o vence.
	 * @prop {string} children - Texto del badge.
	 */

	import type { Snippet } from 'svelte';

	type Props = {
		tono?: 'neutra' | 'resuelta' | 'vence';
		children: Snippet;
	};

	let { tono = 'neutra', children }: Props = $props();

	// Decide la pill según el tono: neutra ink, resuelta success, vence warning.
	const clases = $derived(
		tono === 'resuelta'
			? 'bg-success-soft text-success-deep'
			: tono === 'vence'
				? 'bg-warning-soft text-warning'
				: 'bg-ink-100 text-ink-700'
	);
</script>

<span class="inline-flex items-center rounded-full px-2 py-0.5 text-caption {clases}">
	{@render children()}
</span>
