<!--
TYPE: Functional
ROLE: Alta de posta UI-09 en ruta propia
RESPONSIBILITY: Pide sesión y monta el editor en mode crear con borrador local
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
	import PostEditorPage from '$lib/features/posts/PostEditorPage.svelte';
	import { keyBorrador } from '$lib/features/posts/borrador';
	import { session } from '$lib/stores/session.svelte';

	const BORRADOR = keyBorrador('crear');
	let listo = $state(false);

	// Propósito: solo con sesión; el visitante va a login y vuelve acá.
	onMount(async () => {
		await session.iniciar();
		if (!session.isAuthenticated()) await goto('/login?redirect=/postas/nueva');
		else listo = true;
	});
</script>

{#if listo}
	<PostEditorPage mode="crear" borradorKey={BORRADOR} />
{/if}
