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
	import { TEXTO_SIN_CONEXION, transicionRed, type EstadoRed } from './sinConexion';

	let sinConexion = $state(browser ? !navigator.onLine : false);

	const reintentar = (): void => {
		try {
			window.location.reload();
		} catch {
			// Sin location no hay nada que recargar.
		}
	}

	$effect(() => {
		if (!browser) return;
		const off = () => {
			sinConexion = transicionRed(
				sinConexion ? 'sin-conexion' : 'en-linea',
				'offline'
			).estado === 'sin-conexion';
		};
		const on = () => {
			const r = transicionRed(sinConexion ? 'sin-conexion' : 'en-linea', 'online');
			sinConexion = r.estado === 'sin-conexion';
			if (r.reintentar) reintentar();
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
		class="sticky top-16 z-nav border-b border-warning bg-warning-soft px-4 py-2 text-center text-body text-ink-900"
	>
		{TEXTO_SIN_CONEXION}
	</div>
{/if}
