<script lang="ts">
	import { caida } from '$lib/voz/messages';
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
	import { zonaApi } from '$lib/features/posts/api';
	import {
		crearMapa,
		cargarLeaflet,
		iconoMarcador,
		type EstadoMarcador
	} from '$lib/features/map/leaflet';
	import Icon, { type IconName } from '$lib/design-system/primitives/Icon.svelte';

	type Props = {
		/** Latitud del punto seleccionado. */
		lat: number | null;
		/** Longitud del punto seleccionado. */
		lng: number | null;
		/** Estado de verificación (bindeable: el form lo lee para bloquear). */
		status?: 'idle' | 'loading' | 'inside' | 'outside' | 'error';
	};

	let {
		lat = $bindable(null),
		lng = $bindable(null),
		status = $bindable('idle')
	}: Props = $props();

	let mapEl: HTMLDivElement | null = null;
	let map: LeafletMap | null = null;
	let marcador: Marker | null = null;
	let zoneName: string | null = $state(null);
	let cancelador: AbortController | null = null;
	let revalidar: ReturnType<typeof setTimeout> | null = null;

	/** Feedback por estado: nombre de Icono + clase + texto. */
	const STATUS_FEEDBACK: Record<string, { icono: IconName; clase: string; texto: string; gira: boolean }> = {
		loading: {
			icono: 'LoaderCircle',
			clase: 'text-ink-600',
			texto: 'Verificando ubicación…',
			gira: true
		},
		inside: {
			icono: 'CircleCheck',
			clase: 'text-success',
			texto: 'Dentro del área verificada',
			gira: false
		},
		outside: {
			icono: 'CircleX',
			clase: 'text-danger',
			texto: 'Fuera del área verificada',
			gira: false
		},
		error: {
			icono: 'TriangleAlert',
			clase: 'text-warning',
			texto: caida('verificar — revisá tu conexión'),
			gira: false
		}
	};

	/** Verifica el punto; cancela el vuelo anterior para evitar races. */
	const verifyPoint = async (latVal: number, lngVal: number): Promise<void> => {
		cancelador?.abort();
		cancelador = new AbortController();
		const { signal } = cancelador;
		status = 'loading';
		try {
			const result = await zonaApi.verificar(latVal, lngVal, signal);
			if (signal.aborted) return;
			status = result.dentro ? 'inside' : 'outside';
			zoneName = result.zona;
		} catch {
			if (signal.aborted) return;
			// Red ≠ fuera del área: cualquier fallo técnico es estado error.
			status = 'error';
			zoneName = null;
		}
	}

	/** Coloca (o mueve) el marcador con el color del estado dado. */
	const colocarMarcador = (
		L: Awaited<ReturnType<typeof cargarLeaflet>>,
		m: LeafletMap,
		latVal: number,
		lngVal: number,
		color: EstadoMarcador
	): void => {
		if (marcador) m.removeLayer(marcador);
		marcador = L.marker([latVal, lngVal], { icon: iconoMarcador(L, color) }).addTo(m);
	}

	onMount(async () => {
		const L = await cargarLeaflet();
		await tick();
		if (!mapEl) return;

		const instancia = crearMapa(L, mapEl);
		// El form vive en un modal con fly 160ms: el mapa mide 0 durante
		// la transición y deja tiles grises si no se revalida el tamaño.
		revalidar = setTimeout(() => instancia.invalidateSize(), 200);

		instancia.on('click', async (e: LeafletMouseEvent) => {
			const clickLat = e.latlng.lat;
			const clickLng = e.latlng.lng;

			colocarMarcador(L, instancia, clickLat, clickLng, 'loading');

			lat = clickLat;
			lng = clickLng;

			await verifyPoint(clickLat, clickLng);

			const color = status === 'inside' ? 'inside' : status === 'outside' ? 'outside' : 'loading';
			marcador?.setIcon(iconoMarcador(L, color));
		});

		map = instancia;
	});

	onDestroy(() => {
		if (revalidar) clearTimeout(revalidar);
		cancelador?.abort();
		map?.remove();
		map = null;
	});

	/** Limpia el marcador y las coordenadas. */
	const limpiarMarcador = () => {
		cancelador?.abort();
		if (map && marcador) {
			map.removeLayer(marcador);
			marcador = null;
		}
		lat = null;
		lng = null;
		status = 'idle';
		zoneName = null;
	}

	/** Fija un punto desde coordenadas tipeadas (sin mapa): lo mismo que un click. */
	const fijarManual = async (latVal: number, lngVal: number): Promise<void> => {
		if (!map) return;
		const L = await cargarLeaflet();
		colocarMarcador(L, map, latVal, lngVal, 'loading');
		map.setView([latVal, lngVal]);
		lat = latVal;
		lng = lngVal;
		await verifyPoint(latVal, lngVal);
		const color = status === 'inside' ? 'inside' : status === 'outside' ? 'outside' : 'loading';
		marcador?.setIcon(iconoMarcador(L, color));
	}

	let latTexto = $state('');
	let lngTexto = $state('');
	let errorManual: string | null = $state(null);

	/** Valida el par tipeado y lo fija en el mapa. */
	const aplicarManual = () => {
		const la = Number(latTexto.replace(',', '.'));
		const ln = Number(lngTexto.replace(',', '.'));
		if (!Number.isFinite(la) || la < -90 || la > 90) {
			errorManual = 'Latitud inválida: un número entre -90 y 90';
			return;
		}
		if (!Number.isFinite(ln) || ln < -180 || ln > 180) {
			errorManual = 'Longitud inválida: un número entre -180 y 180';
			return;
		}
		errorManual = null;
		void fijarManual(la, ln);
	}
</script>

<div class="location-picker">
	<!-- Mapa -->
	<div
		bind:this={mapEl}
		class="map-container"
		role="application"
		aria-label="Mapa para elegir la ubicación de la posta"
	></div>

	<!-- Feedback de verificación -->
	{#if lat !== null && lng !== null}
		{@const fb = STATUS_FEEDBACK[status === 'idle' ? 'loading' : status]}
		<div class="mt-2 flex items-center justify-between gap-2">
			<span class="flex items-center gap-1 text-caption font-medium {fb.clase}">
				<Icon nombre={fb.icono} gira={fb.gira} />
				{fb.texto}
				{#if status === 'inside' && zoneName}
					<span class="text-ink-600">— {zoneName}</span>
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

	<!-- Carga manual (alternativa al mapa: teclado y lectores de pantalla) -->
	<div class="mt-2 flex flex-wrap items-end gap-2">
		<label class="flex flex-col gap-1 text-caption text-ink-600">
			Latitud
			<input
				type="text"
				inputmode="decimal"
				class="w-28 border border-ink-300 bg-paper px-2 py-1 text-body text-ink-900"
				placeholder="-26.830000"
				bind:value={latTexto}
				aria-label="Latitud en grados decimales"
			/>
		</label>
		<label class="flex flex-col gap-1 text-caption text-ink-600">
			Longitud
			<input
				type="text"
				inputmode="decimal"
				class="w-28 border border-ink-300 bg-paper px-2 py-1 text-body text-ink-900"
				placeholder="-65.200000"
				bind:value={lngTexto}
				aria-label="Longitud en grados decimales"
			/>
		</label>
		<button
			type="button"
			class="cursor-pointer border border-ink-300 px-2 py-1 text-caption text-ink-900 transition-colors hover:bg-ink-200"
			onclick={aplicarManual}
		>
			Ubicar
		</button>
	</div>
	{#if errorManual}
		<p role="alert" class="mt-1 text-caption text-danger">{errorManual}</p>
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
