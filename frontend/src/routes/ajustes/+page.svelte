<script lang="ts">
	/**
	 * @component AjustesPage
	 * @description Entrada /ajustes (PERF-05 + UI-11): exige sesión y monta el shell en Perfil.
	 */
	import { goto } from '$app/navigation';
	import { session } from '$lib/stores/session.svelte';
	import { redirectLogin } from '$lib/features/settings/secciones';
	import AjustesShell from '$lib/features/settings/SettingsShell.svelte';

	// Propósito: el onMount único perdía la carrera si la sesión no estaba
	// lista (redirectLogin devuelve null con !listo y nunca se reevaluaba).
	let sessionReady = $state(false);
	$effect(() => {
		if (!session.getCargando() && !sessionReady) {
			sessionReady = true;
			const r = redirectLogin(session.getListo(), session.getAutenticado(), '/ajustes');
			if (r) void goto(r);
		}
	});
</script>

<AjustesShell seccion="perfil" />
