<script lang="ts">
	import { browser } from '$app/environment';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { session } from '$lib/stores.svelte';
	import { exigeTerminos, urlAceptacionTerminos } from '$lib/features/legales/docs';
	import { avisos } from '$lib/stores.svelte';
	import '../app.css';
	import Shell from '$lib/features/navegacion/Shell.svelte';
	import ToastContainer from '$lib/diseno/primitives/ToastContainer.svelte';
	import ConfirmHost from '$lib/diseno/primitives/ConfirmHost.svelte';
	import { onMount } from 'svelte';
	import { atenderRelevo } from '$lib/nucleo/relevo';
	import { verifyApi } from '$lib/features/cuenta';
	import { toast } from '$lib/stores.svelte';

	let { children } = $props();

	// Propósito: validar la sesión por cookie al arrancar (401 = visitante,
	// sin redirigir); el canal entre pestañas queda suscripto en init.
	// UI-40: con sesión y términos sin aceptar, toda ruta protegida
	// redirige a /terminos?pendiente=1 hasta aceptar o salir.
	// El enlace del correo puede abrir una pestaña nueva: si esta ya tiene
	// sesión, confirma acá y la otra se cierra, sin duplicar Posta.
	onMount(() =>
		atenderRelevo(async (token) => {
			if (!session.isAuthenticated()) return;
			await verifyApi.confirmarEmail(token);
			toast.show('success', 'Correo verificado.');
			await session.refresh();
		})
	);

	if (browser) {
		session.init();
		void session.refresh().then(() => {
			void avisos.iniciar();
			if (
				session.isAuthenticated() &&
				session.getTermsAccepted() === false &&
				exigeTerminos(page.url.pathname, false)
			) {
				void goto(urlAceptacionTerminos(page.url.pathname));
			}
		});
		$effect(() => {
			if (
				session.isReady() &&
				session.isAuthenticated() &&
				session.getTermsAccepted() === false &&
				exigeTerminos(page.url.pathname, false)
			) {
				void goto(urlAceptacionTerminos(page.url.pathname));
			}
		});
	}
</script>

<svelte:head>
</svelte:head>

<ToastContainer />
<ConfirmHost />
<Shell>
	{@render children()}
</Shell>
