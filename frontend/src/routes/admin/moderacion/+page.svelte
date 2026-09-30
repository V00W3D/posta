<script lang="ts">
	/**
	 * @component Page
	 * @description Compatibilidad: la cola vive en /admin (pestaña Reportes);
	 *   esta ruta redirige ahí para no romper enlaces viejos.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';

	onMount(() => {
		void goto('/admin?tab=reportes', { replaceState: true });
	});
</script>

<svelte:head><title>Moderación — Posta</title></svelte:head>

<main class="mx-auto max-w-3xl px-4 py-6">
	<p class="text-body text-ink-700">
		La moderación vive ahora en el panel. <a class="underline" href="/admin?tab=reportes">Ir a Reportes</a>
	</p>
</main>
