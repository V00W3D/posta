<!--
TYPE: Functional
ROLE: Insignia no interactiva de DIS-09 (Empresa, Grupo, Admin, Resuelta…)
RESPONSIBILITY: Etiqueta kicker editorial sin interacción ni foco
MAIN OPERATION: Renderiza un span con trazo de acento y texto versalita
-->
<script lang="ts">
	/**
	 * @component Badge — Insignia DIS-09
	 * @description Etiqueta no interactiva («Empresa», «Grupo», «Admin»,
	 *              trazo vertical de color + versalitas con tracking, sin
	 *              fondo relleno ni forma de píldora. Se lee como la
	 *              volanta de una sección de diario, no como un tag de SaaS.
	 *
	 * @prop {string} color - Color hex de acento (ej. accent_hex de la categoría).
	 * @prop {string} children - Texto del badge.
	 */

	import type { Snippet } from 'svelte';

	interface Props {
		color?: string;
		children: Snippet;
	}

	let { color = 'var(--color-brand)', children }: Props = $props();
</script>

<span class="type-kicker inline-flex items-center gap-2" style="color: {color};">
	<span class="h-2.5 w-0.5 shrink-0" style="background-color: {color};"></span>
	{@render children()}
</span>
