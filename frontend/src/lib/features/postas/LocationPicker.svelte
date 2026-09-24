<script lang="ts">
	/**
	 * @component LocationPicker
	 * @description Mapa para seleccionar ubicación: click → marcador → verificación
	 *              en vivo contra GET /zona/verificar. Cancela verificaciones
	 *              viejas (AbortController) y distingue error de red de
	 *              "fuera del área".
	 *
	 * @prop {number | null} lat - Latitud seleccionada (bindeable).
	 * @prop {number | null} lng - Longitud seleccionada (bindeable).
	 */

	import { onMount, onDestroy, tick } from 'svelte';
	import type { LeafletMouseEvent, Map as LeafletMap, Marker } from 'leaflet';
	import { zonaApi } from '$lib/features/postas/api';
	import {
		crearMapa,
		cargarLeaflet,
		iconoMarcador,
		type EstadoMarcador
	} from '$lib/features/mapa/leaflet';
	import { AlertTriangle, LoaderCircle, XCircle, CheckCircle2 } from '@lucide/svelte';

	interface Props {
		/** Latitud del punto seleccionado. */
		lat: number | null;
		/** Longitud del punto seleccionado. */
		lng: number | null;
	}

	let { lat = $bindable(null), lng = $bindable(null) }: Props = $props();

	let mapaEl: HTMLDivElement | null = null;
	let mapa: LeafletMap | null = null;
	let marcador: Marker | null = null;
	let estado: 'idle' | 'loading' | 'inside' | 'outside' | 'error' = $state('idle');
	let zonaNombre: string | null = $state(null);
	let cancelador: AbortController | null = null;
	let revalidar: ReturnType<typeof setTimeout> | null = null;

	/** Feedback por estado: ícono lucide + clase + texto. */
	const ESTADOS = {
		loading: { icono: LoaderCircle, clase: 'text-ink-600', texto: 'Verificando ubicación…', gira: true },
		inside: { icono: CheckCircle2, clase: 'text-success', texto: 'Dentro del área verificada', gira: false },
		outside: { icono: XCircle, clase: 'text-danger', texto: 'Fuera del área verificada', gira: false },
		error: { icono: AlertTriangle, clase: 'text-warning', texto: 'No se pudo verificar — revisá tu conexión', gira: false }
	} as const;

	/** Verifica el punto; cancela el vuelo anterior para evitar races. */
	async function verificarPunto(latVal: number, lngVal: number): Promise<void> {
		cancelador?.abort();
		cancelador = new AbortController();
		const { signal } = cancelador;
		estado = 'loading';
		try {
			const result = await zonaApi.verificar(latVal, lngVal, signal);
			if (signal.aborted) return;
			estado = result.dentro ? 'inside' : 'outside';
			zonaNombre = result.zona;
		} catch {
			if (signal.aborted) return;
			// Red ≠ fuera del área: cualquier fallo técnico es estado error.
			estado = 'error';
			zonaNombre = null;
		}
	}

	/** Coloca (o mueve) el marcador con el color del estado dado. */
	function colocarMarcador(
		L: Awaited<ReturnType<typeof cargarLeaflet>>,
		m: LeafletMap,
		latVal: number,
		lngVal: number,
		color: EstadoMarcador
	): void {
		if (marcador) m.removeLayer(marcador);
		marcador = L.marker([latVal, lngVal], { icon: iconoMarcador(L, color) }).addTo(m);
	}

	onMount(async () => {
		const L = await cargarLeaflet();
		await tick();
		if (!mapaEl) return;

		const instancia = crearMapa(L, mapaEl);
		// El form vive en un modal con fly 160ms: el mapa mide 0 durante
		// la transición y deja tiles grises si no se revalida el tamaño.
		revalidar = setTimeout(() => instancia.invalidateSize(), 200);

		instancia.on('click', async (e: LeafletMouseEvent) => {
			const clickLat = e.latlng.lat;
			const clickLng = e.latlng.lng;

			colocarMarcador(L, instancia, clickLat, clickLng, 'loading');

			lat = clickLat;
			lng = clickLng;

			await verificarPunto(clickLat, clickLng);

			const color = estado === 'inside' ? 'inside'
				: estado === 'outside' ? 'outside'
				: 'loading';
			marcador?.setIcon(iconoMarcador(L, color));
		});

		mapa = instancia;
	});

	onDestroy(() => {
		if (revalidar) clearTimeout(revalidar);
		cancelador?.abort();
		mapa?.remove();
		mapa = null;
	});

	/** Limpia el marcador y las coordenadas. */
	function limpiarMarcador() {
		cancelador?.abort();
		if (mapa && marcador) {
			mapa.removeLayer(marcador);
			marcador = null;
		}
		lat = null;
		lng = null;
		estado = 'idle';
		zonaNombre = null;
	}
</script>

<div class="location-picker">
	<!-- Mapa -->
	<div bind:this={mapaEl} class="map-container"></div>

	<!-- Feedback de verificación -->
	{#if lat !== null && lng !== null}
		{@const fb = ESTADOS[estado === 'idle' ? 'loading' : estado]}
		{@const Icono = fb.icono}
		<div class="mt-2 flex items-center justify-between gap-2">
			<span class="flex items-center gap-1 text-caption font-medium {fb.clase}">
				<Icono size={14} class={fb.gira ? 'animate-spin' : ''} />
				{fb.texto}
				{#if estado === 'inside' && zonaNombre}
					<span class="text-ink-600">— {zonaNombre}</span>
				{/if}
			</span>

			<button
				type="button"
				class="cursor-pointer text-caption text-ink-600 transition-colors hover:text-danger"
				onclick={limpiarMarcador}
			>
				Limpiar
			</button>
		</div>

		<!-- Coordenadas como texto técnico -->
		<p class="mt-1 text-caption text-ink-600">
			{lat.toFixed(6)}, {lng.toFixed(6)}
		</p>
	{:else}
		<p class="mt-2 text-caption text-ink-600">
			Hacé click en el mapa para marcar la ubicación de la posta
		</p>
	{/if}
</div>

<style>
	.location-picker :global(.map-container) {
		height: 250px;
		border-radius: var(--radius-sm);
		border: 1px solid var(--color-ink-300);
		overflow: hidden;
	}
</style>
