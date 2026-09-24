<script lang="ts">
	import favicon from '$lib/assets/favicon.svg';
	import { onMount } from 'svelte';
	import { session } from '$lib/stores/session.svelte';
	import '../app.css';
	import ToastContainer from '$lib/design-system/primitives/ToastContainer.svelte';
	import ConfirmHost from '$lib/design-system/primitives/ConfirmHost.svelte';

	let { children } = $props();

	// Propósito: restaurar token + user id persistidos antes del primer fetch.
	onMount(() => session.init());
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

	<ToastContainer />
	<ConfirmHost />
	{@render children()}