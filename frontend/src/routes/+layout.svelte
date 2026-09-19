<script lang="ts">
	import favicon from '$lib/assets/favicon.svg';
	import '../app.css';
	import ToastContainer from '$lib/design-system/primitives/ToastContainer.svelte';
	import ConfirmHost from '$lib/design-system/primitives/ConfirmHost.svelte';

	let { children } = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

	<ToastContainer />
	<ConfirmHost />
	{@render children()}