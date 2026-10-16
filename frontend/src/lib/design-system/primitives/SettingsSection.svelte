<!--
TYPE: Functional
ROLE: Sección de ajustes (tarjeta + título)
RESPONSIBILITY: Una sola forma de sección en ajustes; el contenido va en `children`
MAIN OPERATION: Renderiza section bordeada con h2 display; `danger` tiñe el título
-->
<script lang="ts">
	/**
	 * @component SettingsSection
	 * @description Tarjeta de sección de ajustes con título. Cubre las 13
	 * secciones de settings (hasta el typo del doble espacio se repetía).
	 */
	import type { Snippet } from 'svelte';

	type Props = {
		titulo: string;
		/** Título en danger (Zona de peligro). */
		danger?: boolean;
		children: Snippet;
	};

	let { titulo, danger = false, children }: Props = $props();
</script>

<section class="round-lg border {danger ? 'border-danger' : 'border-ink-300'} bg-paper-raised p-4" aria-label={titulo}>
	<h2 class="font-display text-lg font-bold {danger ? 'text-danger' : 'text-ink-900'}">{titulo}</h2>
	{@render children()}
</section>
