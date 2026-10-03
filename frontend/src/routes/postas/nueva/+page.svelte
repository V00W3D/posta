<!--
TYPE: Functional
ROLE: Alta de posta UI-09 en ruta propia
RESPONSIBILITY: Pide sesión y monta el editor en modo crear con borrador local
MAIN OPERATION: Redirige a /login?redirect=/postas/nueva sin sesión
-->
<script lang="ts">
	/**
	 * @component NuevaPostaPage
	 * @description Ruta `/postas/nueva` (UI-09): editor en 2 columnas con
	 *              preview viva. Sin sesión redirige a login con redirect.
	 *              El modal `?publicar=1` del feed sigue intacto.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import PostaEditorPagina from '$lib/features/postas/PostaEditorPagina.svelte';
	import { claveBorrador } from '$lib/features/postas/borrador';
	import { session } from '$lib/stores/session.svelte';

	const BORRADOR = claveBorrador('crear');
	let listo = $state(false);

	// Propósito: solo con sesión; el visitante va a login y vuelve acá.
	onMount(async () => {
		await session.iniciar();
		if (!session.getAutenticado()) await goto('/login?redirect=/postas/nueva');
		else listo = true;
	});
</script>

{#if listo}
	<PostaEditorPagina modo="crear" borradorKey={BORRADOR} />
{/if}
