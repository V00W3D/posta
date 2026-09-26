<script lang="ts">
	import favicon from '$lib/assets/favicon.svg';
	import { browser } from '$app/environment';
	import { session } from '$lib/stores/session.svelte';
	import '../app.css';
	import ToastContainer from '$lib/design-system/primitives/ToastContainer.svelte';
	import ConfirmHost from '$lib/design-system/primitives/ConfirmHost.svelte';

	let { children } = $props();

	// Propósito: restaurar identidad y, si hay "recuérdame", completar el
	// access en memoria con un refresh silencioso antes del primer fetch.
	if (browser) {
		const pedirRefresh = session.init();
		if (pedirRefresh) {
			void import('$lib/core/http').then((m) => m.http.intentarRefreshSilencioso());
		}
	}
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

	<ToastContainer />
	<ConfirmHost />
	{@render children()}