<script lang="ts">
	/**
	 * @component Page
	 * @description Portada UI-01 solo para visitantes: titular, mapa vivo,
	 *              papelitos públicos, pasos, buscador y pie legal. Con
	 *              sesión redirige a /mapa. Titular y CTA sin esperar al mapa.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { session } from '$lib/stores/session.svelte';
	import { worldApi } from '$lib/features/world/api';
	import type { Posta } from '$lib/domain/posta';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Papelito from '$lib/features/postas/Papelito.svelte';
	import MapaVivo from '$lib/features/portada/MapaVivo.svelte';
	import {
		ROTACIONES_PAPELITOS,
		PASOS_PORTADA,
		PLACEHOLDER_BUSCADOR,
		recortarDoce,
		recortarTres,
		urlBusquedaPortada,
		debeIrAMapa
	} from '$lib/features/portada/portada';

	let cajas = $state<Array<{ username: string }>>([]);
	let mapaFallo = $state(false);
	let papelitos = $state<Posta[]>([]);
	let busqueda = $state('');

	// Propósito: redirige con sesión y carga datos públicos en paralelo.
	onMount(() => {
		if (debeIrAMapa(session.listo, session.autenticado)) {
			void goto('/mapa', { replaceState: true });
			return;
		}
		worldApi
			.plots()
			.then((p) => {
				cajas = recortarDoce(p.filter((x) => !x.privada));
			})
			.catch(() => {
				mapaFallo = true;
			});
		// Solo públicos: feed global sin sesión trae lo visible.
		worldApi
			.feed(3, 0)
			.then((f) => {
				papelitos = recortarTres(f);
			})
			.catch(() => {
				papelitos = [];
			});
	});

	function buscar(e: SubmitEvent): void {
		e.preventDefault();
		void goto(urlBusquedaPortada(busqueda));
	}

	// Propósito: si la sesión se valida tarde (arranque), redirige al resolverse.
	$effect(() => {
		if (debeIrAMapa(session.listo, session.autenticado)) void goto('/mapa', { replaceState: true });
	});
</script>

<svelte:head>
	<title>Posta — Tu barrio, en un mapa</title>
	<meta
		name="description"
		content="Encontrá lo que necesitás y publicá lo que ofrecés. Cada persona y cada grupo tiene su caja en la ciudad."
	/>
</svelte:head>

{#if session.listo && session.autenticado}
	<main class="mx-auto max-w-xl px-4 py-16 text-center">
		<p class="text-body text-ink-600">
			Ya entraste; llevándote al <a href="/mapa" class="font-bold underline hover:text-brand">mapa</a>…
		</p>
	</main>
{:else}
	<div class="min-h-dvh bg-paper text-ink-900">
		<main class="mx-auto grid max-w-6xl grid-cols-1 items-start gap-8 px-4 py-8 lg:grid-cols-3">
			<section class="flex flex-col items-start justify-center gap-4" aria-labelledby="titular">
				<h1 id="titular" class="text-display-xl">TU BARRIO, EN UN MAPA.</h1>
				<p class="text-body-lg text-ink-700">
					Encontrá lo que necesitás y publicá lo que ofrecés. Cada persona y cada grupo tiene su caja
					en la ciudad.
				</p>
				<Button variant="principal" size="lg" onclick={() => void goto('/register')}>Crear mi caja</Button>
				<a href="/mapa" class="text-body text-brand hover:underline">Ver la ciudad sin cuenta</a>
			</section>

			<section
				aria-label="Mapa vivo de la ciudad"
				class="h-60 w-full overflow-hidden rounded-lg lg:h-80"
			>
				<MapaVivo {cajas} fallo={mapaFallo} />
			</section>

			<section aria-label="Cómo empezar" class="lg:col-start-1 lg:row-start-2">
				<ol class="flex gap-4 overflow-x-auto lg:flex-col">
					{#each PASOS_PORTADA as paso (paso)}
						<li class="text-body min-w-40 font-medium">{paso}</li>
					{/each}
				</ol>
			</section>

			{#if papelitos.length > 0}
				<section
					aria-label="Papelitos de la zona más activa"
					class="flex flex-col gap-4 lg:col-start-3 lg:row-start-1"
				>
					{#each papelitos as posta, i (posta.id)}
						<div style="transform: rotate({ROTACIONES_PAPELITOS[i % 3]}deg)">
							<Papelito {posta} tamano="tarjeta" />
						</div>
					{/each}
				</section>
			{/if}

			<section aria-label="Buscar en la ciudad" class="lg:col-start-2 lg:col-span-2 lg:row-start-2">
				<form
					onsubmit={buscar}
					role="search"
					class="flex flex-col gap-2 sm:flex-row sm:items-center"
				>
					<label for="q-portada" class="sr-only">Buscar en la ciudad</label>
					<input
						id="q-portada"
						type="search"
						bind:value={busqueda}
						placeholder={PLACEHOLDER_BUSCADOR}
						autocomplete="off"
						class="field-control h-12 rounded-md border border-ink-300 bg-paper-raised px-4"
					/>
					<Button type="submit" variant="brand">Buscar</Button>
				</form>
			</section>
		</main>
	</div>
{/if}

<style>
	@media (max-width: 1023px) {
		main section[aria-label='Mapa vivo de la ciudad'] {
			height: 240px;
		}
	}
</style>
