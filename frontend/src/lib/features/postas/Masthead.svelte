<script lang="ts">
/**
 * @component Masthead
 * @description Cabecera editorial del diario: nombre, dateline y acciones
 *              (tema + espacio de sesión). La navegación de secciones va
 *              por slot para no acoplar el filtro.
 *
 * @prop {string} fecha - Fecha editorial ("viernes 12 de septiembre...").
 */
import ThemeToggle from '$lib/features/postas/ThemeToggle.svelte';
import { goto } from '$app/navigation';
import { session } from '$lib/stores/session.svelte';
import type { Snippet } from 'svelte';

interface Props {
	/** Línea de fecha del masthead. */
	fecha: string;
	/** Navegación de secciones (tabs). */
	navegacion?: Snippet;
}

let { fecha, navegacion }: Props = $props();

// Propósito: cierra la sesión y vuelve a la cartelera sin sesión.
async function salir() {
	session.logout();
	await goto('/');
}
</script>

<header class="border-b border-ink-300 bg-paper px-4 pt-5 pb-3">
	<div class="masthead-rule mx-auto flex max-w-5xl items-end justify-between">
		<div>
			<h1 class="font-display text-4xl font-semibold tracking-tight text-ink-900">Posta</h1>
			<p class="mt-1 text-caption tracking-wide text-ink-600 capitalize">
				{fecha} · Cartelera hiperlocal verificada
			</p>
		</div>
		<div class="flex items-center gap-2 pb-1">
			<ThemeToggle />
			{#if session.autenticado}
				<span class="max-w-32 truncate text-caption text-ink-600">{session.userId}</span>
				<button
					type="button"
					class="cursor-pointer text-caption underline hover:text-brand"
					onclick={salir}
				>
					Salir
				</button>
			{:else}
				<a href="/login" class="text-caption underline hover:text-brand">Entrar</a>
				<a href="/register" class="text-caption underline hover:text-brand">Registrarse</a>
			{/if}
		</div>
	</div>

	{#if navegacion}
		<div class="mx-auto mt-3 max-w-5xl">
			{@render navegacion()}
		</div>
	{/if}
</header>
