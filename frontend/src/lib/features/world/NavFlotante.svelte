<!--
TYPE: Functional
ROLE: Botón flotante único que alterna Feed y Mapa
RESPONSIBILITY: Un solo botón circular abajo-derecha con icono según vista
MAIN OPERATION: Navega a la vista contraria (/feed <-> /mapa) y cambia el icono
-->
<script lang="ts">
	/**
	 * @component NavFlotante
	 * @description Botón circular flotante abajo-derecha: en /feed muestra
	 *              icono de mapa (va a /mapa); en /mapa muestra icono de
	 *              feed (va a /feed). La salida de sesión vive en el feed.
	 */
	import { goto } from '$app/navigation';

	interface Props {
		vista: 'feed' | 'mapa';
	}

	let { vista }: Props = $props();

	// Propósito: alterna a la vista contraria; sin animación ni indicador.
	function alternar() {
		void goto(vista === 'feed' ? '/mapa' : '/feed');
	}
</script>

<button
	type="button"
	class="pointer-events-auto absolute right-4 bottom-4 z-20 flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-ink-900 text-paper shadow-lg hover:opacity-90"
	aria-label={vista === 'feed' ? 'Ir al mapa' : 'Ir al feed'}
	title={vista === 'feed' ? 'Mapa' : 'Feed'}
	onclick={alternar}
>
	{#if vista === 'feed'}
		<!-- Icono mapa: pliegue estilizado -->
		<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
			<path
				d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Zm0 0v14m6-12v14"
				stroke="currentColor"
				stroke-width="2"
				stroke-linejoin="round"
			/>
		</svg>
	{:else}
		<!-- Icono feed: líneas de texto -->
		<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
			<path
				d="M4 6h16M4 10h16M4 14h10M4 18h7"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
			/>
		</svg>
	{/if}
</button>
