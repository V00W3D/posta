<!--
TYPE: Functional
ROLE: Página /system: redirige al primer paso del primer flujo.
RESPONSIBILITY: Sin contenido propio; la URL canónica siempre es /system/[flujo]/[paso].
-->
<script lang="ts">
	/**
	 * @component SystemPage
	 * @description Puerta: manda a /system/entrar/1.
	 */
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { FLOWS } from '$lib/features/system/data';

	onMount(() => {
		void goto(`/system/${FLOWS[0]!.id}/1`, { replaceState: true });
	});
</script>
