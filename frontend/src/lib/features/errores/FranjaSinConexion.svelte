<!--
TYPE: Functional
ROLE: Franja de estado sin conexión bajo la cabecera
RESPONSIBILITY: Avisar sin red y reintentar solo al volver
MAIN OPERATION: Escucha online/offline y recarga al recuperar la red
-->
<script lang="ts">
	/**
	 * @component FranjaSinConexion
	 * @description Franja warning fija bajo la cabecera cuando no hay red.
	 *              Reintenta sola al volver la conexión.
	 */
	import { browser } from '$app/environment';

	let sinConexion = $state(browser ? !navigator.onLine : false);

	function reintentar(): void {
		try {
			window.location.reload();
		} catch {
			// Sin location no hay nada que recargar.
		}
	}

	$effect(() => {
		if (!browser) return;
		const off = () => (sinConexion = true);
		const on = () => {
			sinConexion = false;
			reintentar();
		};
		window.addEventListener('offline', off);
		window.addEventListener('online', on);
		return () => {
			window.removeEventListener('offline', off);
			window.removeEventListener('online', on);
		};
	});
</script>

{#if sinConexion}
	<div
		role="alert"
		class="sticky top-0 z-nav border-b border-amber-300 bg-amber-100 px-4 py-2 text-center text-body text-amber-900"
	>
		Sin conexión. Mostrando lo último que viste.
	</div>
{/if}
