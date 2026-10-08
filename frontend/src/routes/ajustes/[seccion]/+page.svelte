<script lang="ts">
	/**
	 * @component AjusteSeccionPage
	 * @description Sección enlazable de /ajustes (UI-11): /ajustes/privacidad etc.
	 */
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { session } from '$lib/stores/session.svelte';
	import { AJUSTES_SECCIONES, redirectLogin, type AjusteSeccionId } from '$lib/features/settings/secciones';
	import AjustesShell from '$lib/features/settings/SettingsShell.svelte';

	const id = $derived(page.params.seccion as AjusteSeccionId);
	const valida = $derived(AJUSTES_SECCIONES.some((s) => s.id === id));

	// Propósito: el onMount único perdía la carrera si la sesión no estaba
	// lista (redirectLogin devuelve null con !listo y nunca se reevaluaba).
	let sessionReady = $state(false);
	$effect(() => {
		if (!session.getCargando() && !sessionReady) {
			sessionReady = true;
			const r = redirectLogin(session.getListo(), session.getAutenticado(), `/ajustes/${page.params.seccion}`);
			if (r) void goto(r);
			else if (!AJUSTES_SECCIONES.some((s) => s.id === page.params.seccion)) void goto('/ajustes');
		}
	});
</script>

{#if valida}
	<AjustesShell seccion={id} />
{/if}
