<script lang="ts">
	/**
	 * @component AjustesPage
	 * @description Entrada /ajustes (PERF-05 + UI-11): exige sesión y monta el shell en Perfil.
	 */
	import { goto } from '$app/navigation';
	import { onSessionSettled, session } from '$lib/stores.svelte';
	import { redirectLogin } from '$lib/features/ajustes/logic';
	import AjustesShell from '$lib/features/ajustes/SettingsShell.svelte';

	// Propósito: el onMount único perdía la carrera si la sesión no estaba
	// lista (redirectLogin devuelve null con !listo y nunca se reevaluaba).
	let gate = $state({ done: false });
	$effect(() => {
		onSessionSettled(gate, () => {
			const r = redirectLogin(session.isReady(), session.isAuthenticated(), '/ajustes');
			if (r) void goto(r);
		});
	});
</script>

<AjustesShell seccion="perfil" lista />
