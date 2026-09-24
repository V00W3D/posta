<script lang="ts">
	import favicon from '$lib/assets/favicon.svg';
	import { browser } from '$app/environment';
	import { session } from '$lib/stores/session.svelte';
	import { theme } from '$lib/stores/theme.svelte';
	import '../app.css';
	import ToastContainer from '$lib/design-system/primitives/ToastContainer.svelte';
	import ConfirmHost from '$lib/design-system/primitives/ConfirmHost.svelte';

	let { children } = $props();

	// Propósito: restaurar token + user id persistidos antes del primer fetch,
	// y tema guardado (el inline de app.html ya pintó sin flash).
	if (browser) {
		session.init();
		theme.init();
	}
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

	<ToastContainer />
	<ConfirmHost />
	{@render children()}