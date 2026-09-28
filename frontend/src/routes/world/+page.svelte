<script lang="ts">
	/**
	 * @component Page
	 * @description World: ciudad de terrenos visible de fondo + feed clásico
	 *              encima. "Explorar mapa" quita el blur y deja navegar la
	 *              ciudad (solo lectura; click en terreno filtra el feed por
	 *              autor). Publicar vive en el feed y la posta cae en el
	 *              terreno propio. La sesión es un link de texto arriba a la
	 *              derecha; renombrar el terreno (PATCH /cuenta/terreno,
	 *              3–30) vive junto al aviso de publicación.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { createResource, createAction } from '$lib/core/async.svelte';
	import { worldApi, type Parcela } from '$lib/features/world/api';
	import { session } from '$lib/stores/session.svelte';
	import { authApi } from '$lib/features/auth/api';
	import { toast } from '$lib/stores/toast.svelte';
	import CiudadFondo from '$lib/features/world/CiudadFondo.svelte';
	import CardVecino from '$lib/features/world/CardVecino.svelte';
	import FeedCard from '$lib/features/world/FeedCard.svelte';
	import FiltroMapa from '$lib/features/world/FiltroMapa.svelte';
	import MisDatos from '$lib/features/world/MisDatos.svelte';
	import PostaForm from '$lib/features/postas/PostaForm.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import Skeleton from '$lib/design-system/primitives/Skeleton.svelte';
	import { Compass, MapPin, PenLine } from '@lucide/svelte';
	import type { Posta } from '$lib/domain/posta';

	const LIMITE = 20;
	const ciudad = createResource(worldApi.plots);

	let feed: Posta[] = $state([]);
	let cargando = $state(true);
	let trayendoMas = $state(false);
	let hayMas = $state(true);
	let errorFeed: string | null = $state(null);
	let explorando = $state(false);
	let filtroAutor: string | null = $state(null);
	let formAbierto = $state(false);
	let terrenoAbierto = $state(false);
	let terrenoNombre = $state('');
	let datosAbiertos = $state(false);
	let filtroClave: string | null = $state(null);
	let filtroValor: string | null = $state(null);
	let datosTerreno: Array<{ clave: string; valor: string }> = $state([]);
	let cardAbierta = $state(false);

	// Propósito: al elegir terreno se abre la card del vecino con sus
	// datos visibles; cerrar la card quita el filtro. Solo lectura pública.
	async function elegirTerreno(username: string) {
		filtroAutor = username;
		cardAbierta = true;
		datosTerreno = [];
		try {
			datosTerreno = await worldApi.atributosDe(username);
		} catch {
			datosTerreno = [];
		}
	}

	function cerrarCard() {
		cardAbierta = false;
		filtroAutor = null;
		datosTerreno = [];
	}

	let vecino = $derived((ciudad.data ?? []).find((p) => p.username === filtroAutor) ?? null);

	function aplicarFiltroMapa(clave: string | null, valor: string | null) {
		filtroClave = clave;
		filtroValor = valor;
	}

	let resalto = $derived(
		filtroClave && filtroValor ? { clave: filtroClave, valor: filtroValor } : null
	);

	// Propósito: trae un lote del feed global y lo acumula; hay más mientras
	// el lote venga lleno (el backend no devuelve total en el body).
	async function cargarFeed(desdeCero = false) {
		const offset = desdeCero ? 0 : feed.length;
		if (desdeCero) {
			cargando = true;
			errorFeed = null;
		} else trayendoMas = true;
		try {
			const lote = await worldApi.feed(LIMITE, offset);
			feed = desdeCero ? lote : [...feed, ...lote];
			hayMas = lote.length === LIMITE;
		} catch (e) {
			errorFeed = e instanceof Error ? e.message : 'No se pudo cargar el feed';
		} finally {
			cargando = false;
			trayendoMas = false;
		}
	}

	const renombrar = createAction((nombre: string) => worldApi.renombrarTerreno(nombre.trim()), {
		ok: 'Terreno renombrado',
		fallback: 'No se pudo renombrar el terreno',
		onDone: (r) => {
			terrenoNombre = r.terreno_nombre;
			terrenoAbierto = false;
			ciudad.reload();
		}
	});

	onMount(() => {
		ciudad.load();
		void cargarFeed(true);
		const alTecla = (e: KeyboardEvent) => {
			if (e.key === 'Escape' && cardAbierta) cerrarCard();
		};
		window.addEventListener('keydown', alTecla);
		return () => window.removeEventListener('keydown', alTecla);
	});

	// Propósito: el feed visible respeta el filtro por autor del mapa.
	let visibles = $derived(
		filtroAutor ? feed.filter((p) => p.author_username === filtroAutor) : feed
	);
	let terrenoDe = $derived.by(() => {
		const mapa = new Map<string, string>();
		for (const p of ciudad.data ?? []) mapa.set(p.username, p.terreno_nombre);
		return mapa;
	});
	let parcelaDe = $derived.by(() => {
		const mapa = new Map<string, string>();
		for (const p of ciudad.data ?? []) mapa.set(p.username, `${p.plot.x},${p.plot.y}`);
		return mapa;
	});
	let miTerreno = $derived.by(() => {
		if (!session.username) return null;
		return terrenoDe.get(session.username) ?? null;
	});

	function trasCrear() {
		formAbierto = false;
		toast.show('success', '¡Posta publicada en tu terreno!');
		void cargarFeed(true);
		ciudad.reload();
	}

	function abrirTerreno() {
		if (!session.autenticado) {
			toast.show('info', 'Entrá para nombrar tu terreno');
			void goto('/login');
			return;
		}
		terrenoNombre = miTerreno ?? '';
		terrenoAbierto = true;
	}

	function guardarTerreno(e: SubmitEvent) {
		e.preventDefault();
		const v = terrenoNombre.trim();
		if (v.length < 3 || v.length > 30) {
			toast.show('error', 'El nombre va de 3 a 30 caracteres');
			return;
		}
		renombrar.run(v);
	}

	async function publicar() {
		if (!session.autenticado) {
			toast.show('info', 'Entrá para publicar');
			await goto('/login');
			return;
		}
		formAbierto = true;
	}

	async function salir() {
		try {
			await authApi.logout();
		} catch {
			// Sin red igual se sale local.
		}
		session.logout();
		toast.show('info', 'Sesión cerrada');
	}

	let tituloFiltro = $derived(
		filtroAutor ? `Postas de ${filtroAutor}` : 'Lo último del barrio'
	);
</script>

<svelte:head><title>World — Posta</title></svelte:head>

<div class="relative flex h-dvh flex-col overflow-hidden">
	<!-- Ciudad de fondo: visible a través del blur leve, explorable sin blur -->
	<div class="absolute inset-0" aria-hidden={explorando ? undefined : 'true'}>
		<CiudadFondo
				parcelas={(ciudad.data ?? []) as Parcela[]}
				explorable={explorando}
				seleccion={filtroAutor}
				resalto={resalto}
				onterreno={elegirTerreno}
				onvisitar={(u) => goto(`/user/${u}`)}
			/>
		{#if explorando && cardAbierta && vecino}
			<!-- Click afuera cierra la card; la card frena la propagación -->
			<div
				class="absolute inset-0 z-10"
				role="presentation"
				onclick={cerrarCard}
			>
				<div role="presentation" onclick={(e) => e.stopPropagation()} onkeydown={() => {}}>
					<CardVecino
						parcela={vecino}
						atributos={datosTerreno}
						onverpostas={() => (cardAbierta = false)}
						oncerrar={cerrarCard}
					/>
				</div>
			</div>
		{/if}
	</div>

	<main
		class="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-3 py-4 {explorando
			? 'pointer-events-none absolute inset-y-0 right-0 z-10 w-full max-w-md items-stretch border-l border-ink-300 bg-paper-raised'
			: 'relative z-10'}"
	>
		<div class="w-full {explorando ? 'pointer-events-auto max-w-md' : 'max-w-xl'}">
			<div class="mb-3 flex flex-wrap items-center justify-between gap-2">
				<h1 class="font-display text-2xl font-black text-ink-900">World</h1>
				<div class="flex items-center gap-3">
					{#if session.autenticado}
						<span class="text-caption text-ink-700">Hola, <strong>{session.username}</strong></span>
						<button
							type="button"
							class="cursor-pointer text-caption underline hover:text-brand"
							onclick={() => {
								if (!session.autenticado) void goto('/login');
								else datosAbiertos = true;
							}}
						>
							Mis datos
						</button>
						<button
							type="button"
							class="cursor-pointer text-caption underline hover:text-brand"
							onclick={salir}
						>
							Salir
						</button>
					{:else}
						<a href="/login" class="text-caption font-bold underline hover:text-brand">Entrar</a>
					{/if}
					<a href="/feed" class="text-caption font-bold underline hover:text-brand">Feed</a>
					<Button variant={explorando ? 'brand' : 'secondary'} size="sm" onclick={() => (explorando = !explorando)}>
						<Compass size={15} aria-hidden="true" />
						<span>{explorando ? 'Volver al feed' : 'Explorar mapa'}</span>
					</Button>
				</div>
			</div>

			{#if filtroAutor}
				<div class="mb-3 flex flex-col gap-1 rounded-md border border-ink-300 bg-paper-raised px-3 py-2">
					<div class="flex items-center justify-between gap-2">
						<p class="text-body text-ink-900">
							Mirando el terreno de <strong>{filtroAutor}</strong>
						</p>
						<button
							type="button"
							class="cursor-pointer text-caption font-bold underline hover:text-brand"
							onclick={() => { filtroAutor = null; datosTerreno = []; }}
						>
							Quitar filtro
						</button>
					</div>
					{#if datosTerreno.length > 0}
						<ul class="flex flex-wrap gap-2" aria-label="Datos visibles del terreno">
							{#each datosTerreno as d (d.clave)}
								<li class="rounded-full border border-ink-300 bg-paper px-2 py-1 text-caption text-ink-700">
									{d.clave}: {d.valor}
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			{/if}

			{#if explorando}
				<p class="rounded-md border border-ink-300 bg-paper-raised p-4 text-body text-ink-700">
					Estás recorriendo la ciudad. Tocá un terreno para ver sus postas en el feed.
				</p>
				<div class="mt-3">
					<FiltroMapa onfiltro={aplicarFiltroMapa} />
				</div>
				{#if resalto}
					<p class="mt-2 rounded-md border border-senal bg-paper-raised p-3 text-body text-ink-900" role="status">
						Agrupando la ciudad por <strong>{resalto.clave}: {resalto.valor}</strong>: esos
						terrenos quedan plenos y al frente, el resto atenuado.
					</p>
				{/if}
				{#if filtroAutor}
					<div class="mt-3 flex flex-col gap-3">
						<h2 class="font-display text-lg font-bold text-ink-900">{tituloFiltro}</h2>
						{#each visibles as p (p.id)}
							<FeedCard posta={p} terreno={terrenoDe.get(p.author_username) ?? null} parcela={parcelaDe.get(p.author_username) ?? null} onresolver={() => cargarFeed(true)} />
						{:else}
							<p class="rounded-xl bg-paper/95 p-4 text-body text-ink-600">
								{filtroAutor} todavía no publicó postas.
							</p>
						{/each}
						<Button variant="secondary" onclick={() => { explorando = false; }}>Volver al feed</Button>
					</div>
				{/if}
			{:else}
				<div class="mb-3 rounded-md border border-ink-300 bg-paper-raised p-4">
					{#if session.autenticado}
						<p class="text-body text-ink-700">
							Publicás en <strong>{miTerreno ?? 'tu terreno'}</strong> como {session.username}.
							<button
								type="button"
								class="cursor-pointer text-caption underline hover:text-brand"
								onclick={abrirTerreno}
							>
								Renombrar terreno
							</button>
						</p>
					{:else}
						<p class="text-body text-ink-700">Entrá para publicar en tu terreno.</p>
					{/if}
					<div class="mt-2">
						<Button variant="brand" onclick={publicar}>
							<PenLine size={15} aria-hidden="true" />
							<span>Publicar</span>
						</Button>
					</div>
				</div>

				<h2 class="mb-2 font-display text-lg font-bold text-ink-900">{tituloFiltro}</h2>
				{#if cargando}
					<div class="flex flex-col gap-3" aria-busy="true">
						<Skeleton variant="rect" height="120px" />
						<Skeleton variant="rect" height="120px" />
						<Skeleton variant="text" width="30%" />
					</div>
				{:else if errorFeed}
					<div class="rounded-md border border-ink-300 bg-paper-raised py-10 text-center">
						<p class="mb-3 text-body text-danger">{errorFeed}</p>
						<Button variant="secondary" onclick={() => cargarFeed(true)}>Reintentar</Button>
					</div>
				{:else if visibles.length === 0}
					<div class="rounded-md border border-dashed border-ink-300 bg-paper-raised p-8 text-center">
						<MapPin size={28} aria-hidden="true" class="mx-auto mb-2 text-brand" />
						<p class="font-display text-lg font-bold text-ink-900">El barrio está tranqui… por ahora</p>
						<p class="mx-auto mt-1 max-w-sm text-body text-ink-600">
							Todavía no hay postas por acá. Contá qué vendés, qué buscás o qué querés avisar y
							estrená el plano del barrio.
						</p>
						<div class="mt-4 flex justify-center">
							<Button variant="brand" onclick={publicar}>
								<PenLine size={15} aria-hidden="true" />
								<span>Publicar la primera posta</span>
							</Button>
						</div>
					</div>
				{:else}
					<div class="flex flex-col gap-3">
						{#each visibles as p (p.id)}
							<FeedCard posta={p} terreno={terrenoDe.get(p.author_username) ?? null} parcela={parcelaDe.get(p.author_username) ?? null} onresolver={() => cargarFeed(true)} />
						{/each}
						{#if hayMas && !filtroAutor}
							<div class="pt-2 text-center">
								<button
									type="button"
									class="min-h-[44px] cursor-pointer px-4 py-3 text-body font-semibold text-ink-600 underline underline-offset-4 hover:text-brand"
									onclick={() => cargarFeed(false)}
									disabled={trayendoMas}
								>
									{trayendoMas ? 'Trayendo…' : 'Ver más'}
								</button>
							</div>
						{/if}
					</div>
				{/if}
			{/if}
		</div>
	</main>

	<Modal bind:open={formAbierto} title="Nueva posta en tu terreno" onclose={() => (formAbierto = false)}>
		<PostaForm oncreated={trasCrear} oncancel={() => (formAbierto = false)} />
	</Modal>

	<Modal bind:open={terrenoAbierto} title="Nombrar mi terreno" onclose={() => (terrenoAbierto = false)}>
		<form onsubmit={guardarTerreno} class="space-y-4">
			<Input
				label="Nombre del terreno (3 a 30 caracteres)"
				bind:value={terrenoNombre}
				minlength={3}
				maxlength={30}
				required
				placeholder="Ej.: La esquina de Doña Rosa"
			/>
			<div class="flex justify-end gap-2">
				<Button variant="secondary" onclick={() => (terrenoAbierto = false)} disabled={renombrar.pending}>
					Cancelar
				</Button>
				<Button variant="brand" type="submit" loading={renombrar.pending}>
					{renombrar.pending ? 'Guardando…' : 'Guardar'}
				</Button>
			</div>
		</form>
	</Modal>

	<MisDatos open={datosAbiertos} onclose={() => (datosAbiertos = false)} onguardado={() => ciudad.reload()} />
</div>
