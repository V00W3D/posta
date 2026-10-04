<script lang="ts">
	/**
	 * @component NormasPage
	 * @description Redirige al PDF de las Normas de la comunidad.
	 */
	import { onMount } from 'svelte';

	onMount(() => {
		window.location.replace('/normas.pdf');
	});
</script>

<svelte:head><title>Normas de la comunidad — Posta</title></svelte:head>

<p class="p-8 text-body"><a href="/normas.pdf">Abrir las Normas de la comunidad (PDF)</a></p>
