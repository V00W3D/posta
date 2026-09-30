<script lang="ts">
	/**
	 * @component Page
	 * @description Compatibilidad: la auditoría vive en /admin (pestaña Auditoría);
	 *   esta ruta redirige ahí para no romper enlaces viejos.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';

	onMount(() => {
		void goto('/admin?tab=auditoria', { replaceState: true });
	});
</script>

<svelte:head><title>Auditoría — Posta</title></svelte:head>

<main class="mx-auto max-w-3xl px-4 py-6">
	<p class="text-body text-ink-700">
		La auditoría vive ahora en el panel. <a class="underline" href="/admin?tab=auditoria">Ir a Auditoría</a>
	</p>
</main>
