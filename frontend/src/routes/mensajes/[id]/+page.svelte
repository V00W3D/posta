<script lang="ts">
	/**
	 * @component MensajeDetalleRedirect
	 * @description /mensajes/:id redirige a /mensajes?conv= (SPA estática, UI-13).
	 */
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';

	onMount(() => {
		void goto(`/mensajes?conv=${page.params.id}`, { replaceState: true });
	});
</script>

<svelte:head><title>Mensajes — Posta</title></svelte:head>

<p>Cargando conversación…</p>
