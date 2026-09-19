<script lang="ts">
/**
 * @component Masthead
 * @description Cabecera editorial del diario: nombre, dateline y acciones
 *              (tema + espacio de sesión). La navegación de secciones va
 *              por slot para no acoplar el filtro.
 *
 * @prop {string} dateline - Fecha editorial ("viernes 12 de septiembre...").
 */
import ThemeToggle from '$lib/features/carteles/ThemeToggle.svelte';
import type { Snippet } from 'svelte';

interface Props {
	/** Línea de fecha del masthead. */
	dateline: string;
	/** Navegación de secciones (tabs). */
	nav?: Snippet;
}

let { dateline, nav }: Props = $props();
</script>

<header class="border-b border-ink-300 bg-paper px-4 pt-5 pb-3">
	<div class="masthead-rule mx-auto flex max-w-5xl items-end justify-between">
		<div>
			<h1 class="font-display text-4xl font-semibold tracking-tight text-ink-900">Posta</h1>
			<p class="mt-1 text-caption tracking-wide text-ink-600 capitalize">
				{dateline} · Cartelera hiperlocal verificada
			</p>
		</div>
		<div class="flex items-center gap-2 pb-1">
			<ThemeToggle />
			<!-- Espacio reservado para perfil/sesión (auth futuro) -->
			<div
				class="h-8 w-8 rounded-sm border border-dashed border-ink-300 opacity-40"
				title="Próximamente: sesión de usuario"
			></div>
		</div>
	</div>

	{#if nav}
		<div class="mx-auto mt-3 max-w-5xl">
			{@render nav()}
		</div>
	{/if}
</header>
