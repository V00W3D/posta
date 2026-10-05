<!--
TYPE: Functional
ROLE: Redirect POST-10 — /postas/[id] vive inline en el feed
RESPONSIBILITY: Redirigir /postas/:id a /feed?post=:id preservando el historial
MAIN OPERATION: Al montar, navega a /feed?post=<id> con reemplazo
-->
<script lang="ts">
	/**
	 * @component PostaRedirect
	 * @description POST-10 fase 1: el detalle vive inline en el feed; esta
	 *              ruta solo redirige a /feed?post=[id] que expande el post
	 *              en su tarjeta. /postas/[id]/editar sigue viva (otra ruta).
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';

	onMount(() => {
		const id = page.params.id ?? '';
		void goto(`/feed?post=${encodeURIComponent(id)}`, { replaceState: true });
	});
</script>

<svelte:head><title>Abriendo la posta… — Posta</title></svelte:head>

<main class="mx-auto max-w-7xl px-4 py-6">
	<p class="text-body text-ink-600">Abriendo la posta en el feed…</p>
</main>
