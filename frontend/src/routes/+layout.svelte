<script lang="ts">
	import favicon from '$lib/assets/favicon.svg';
	import { browser } from '$app/environment';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { session } from '$lib/stores/session.svelte';
	import { exigeTerminos, urlAceptacionTerminos } from '$lib/features/legales/terminos';
	import { avisos } from '$lib/stores/notifications.svelte';
	import '../app.css';
	import Shell from '$lib/features/nav/Shell.svelte';
	import ToastContainer from '$lib/design-system/primitives/ToastContainer.svelte';
	import ConfirmHost from '$lib/design-system/primitives/ConfirmHost.svelte';

	let { children } = $props();

	// Propósito: validar la sesión por cookie al arrancar (401 = visitante,
	// sin redirigir); el canal entre pestañas queda suscripto en init.
	// UI-40: con sesión y términos sin aceptar, toda ruta protegida
	// redirige a /terminos?pendiente=1 hasta aceptar o salir.
	if (browser) {
		session.init();
		void session.iniciar().then(() => {
			void avisos.iniciar();
			if (
				session.getAutenticado() &&
				session.getTerminosAceptados() === false &&
				exigeTerminos(page.url.pathname, false)
			) {
				void goto(urlAceptacionTerminos(page.url.pathname));
			}
		});
		$effect(() => {
			if (
				session.getListo() &&
				session.getAutenticado() &&
				session.getTerminosAceptados() === false &&
				exigeTerminos(page.url.pathname, false)
			) {
				void goto(urlAceptacionTerminos(page.url.pathname));
			}
		});
	}
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<ToastContainer />
<ConfirmHost />
<Shell>
	{@render children()}
</Shell>
