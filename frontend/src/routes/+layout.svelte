<script lang="ts">
	import favicon from '$lib/assets/favicon.svg';
	import { browser } from '$app/environment';
	import { session } from '$lib/stores/session.svelte';
	import { avisos } from '$lib/stores/avisos.svelte';
	import '../app.css';
	import Shell from '$lib/features/nav/Shell.svelte';
	import ToastContainer from '$lib/design-system/primitives/ToastContainer.svelte';
	import ConfirmHost from '$lib/design-system/primitives/ConfirmHost.svelte';
	import FranjaSinConexion from '$lib/features/errores/FranjaSinConexion.svelte';

	let { children } = $props();

	// Propósito: validar la sesión por cookie al arrancar (401 = visitante,
	// sin redirigir); el canal entre pestañas queda suscripto en init.
	if (browser) {
		session.init();
		void session.iniciar().then(() => avisos.iniciar());
	}
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<ToastContainer />
<ConfirmHost />
<FranjaSinConexion />
<Shell>
	{@render children()}
</Shell>
