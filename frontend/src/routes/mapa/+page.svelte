<script lang="ts">
	/**
	 * @component Page
	 * @description Mapa: ciudad explorable a pantalla completa, solo
	 *              lectura. Click/tap abre la card (foto, bio, visibles,
	 *              postas) y de ahí se visita perfil o grupo; mantener
	 *              presionado o click derecho visita directo. Teclado:
	 *              flechas entre cajas, Enter abre, Esc cierra, +/− zoom,
	 *              0 encuadra, / enfoca el buscador. Vista de
	 *              lista con las mismas parcelas y filtros.
	 */
	import { onMount } from 'svelte';
	import { goto, replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import { createResource } from '$lib/core/async.svelte';
	import { worldApi, type Parcela } from '$lib/features/world/api';
	import { ERRORES } from '$lib/voz/mensajes';
	import { construirQueryVista, parsearVistaMapa } from '$lib/features/world/vistaMapa';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import { contadorBusqueda, type BusquedaMapa } from '$lib/features/world/busquedaMapa';
	import { filtrarParcelas, moverIndice, ordenarParcelas } from '$lib/features/world/navegacion';
	import { elegirAlAzar } from '$lib/features/world/exploracion';
	import CiudadFondo from '$lib/features/world/CiudadFondo.svelte';
	import Minimapa from '$lib/features/world/Minimapa.svelte';
	import CasaCard from '$lib/features/world/CasaCard.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import EstadoVista from '$lib/design-system/primitives/EstadoVista.svelte';

	const ciudad = createResource(worldApi.plots);

	let filtroAutor: string | null = $state(null);
	let datosTerreno: Array<{ clave: string; valor: string }> = $state([]);
	let cardAbierta = $state(false);
	let vista: 'mapa' | 'lista' = $state('mapa');
	let busqueda = $state('');
	let indiceLista = $state(-1);
	let textoMapa = $state('');
	let textoEnv = $state('');
	let resultadoMapa = $state<BusquedaMapa | null>(null);
	let buscandoMapa = $state(false);
	let errorMapa: string | null = $state(null);
	let viaje: { x: number; y: number } | null = $state(null);
	let rectVista: { x0: number; y0: number; x1: number; y1: number } | null = $state(null);
	let buscarTimer: ReturnType<typeof setTimeout> | undefined;
	let urlLista = $state(false);
	let vecinas: Parcela[] = $state([]);
	let seguidos: string[] | null = $state(null);
	let sugerencias: Parcela[] = $state([]);

	// Propósito: Explorar viaja a una caja al azar solo entre las visibles
	// de la búsqueda (o todas si no hay búsqueda). Si no hay, no se mueve.
	function explorar() {
		const base = (textoEnv && resultadoMapa
			? ((ciudad.data ?? []) as Parcela[]).filter((p) => coincidentes?.includes(p.username))
			: ((ciudad.data ?? []) as Parcela[]));
		const p = elegirAlAzar(base);
		if (!p) {
			toast.show('error', 'No hay cajas para explorar en esta vista');
			return;
		}
		viaje = { ...p.plot };
		void elegirTerreno(p.username);
	}

	// Propósito: mantener /mapa?u=&g=&x=&y=&q= al día sin llenar el historial.
	// Qué falla si: se sincroniza en bucle. Efecto: enlace compartible.
	function sincronizarUrl() {
		if (!urlLista) return;
		const q = construirQueryVista({
			u: filtroAutor && !esGrupoSel ? filtroAutor : null,
			g: filtroAutor && esGrupoSel ? filtroAutor : null,
			x: viaje ? Math.round(viaje.x) : null,
			y: viaje ? Math.round(viaje.y) : null,
			q: textoEnv || null
		});
		replaceState(`/mapa${q}`, {});
	}

	let esGrupoSel = $derived(
		filtroAutor ? ((ciudad.data ?? []) as Parcela[]).find((p) => p.username === filtroAutor)?.tipo === 'grupo' : false
	);

	// Propósito: copiar el enlace de la vista actual al portapapeles.
	// Qué falla si: el portapapeles no responde. Efecto: toast ok o error.
	async function copiarEnlace() {
		sincronizarUrl();
		const url = window.location.href;
		try {
			await navigator.clipboard.writeText(url);
			toast.show('success', 'Enlace copiado');
		} catch {
			toast.show('error', 'No se pudo copiar el enlace');
		}
	}

	// Propósito: llevar la cámara a la caja propia (requiere sesión).
	// Qué falla si: la parcela aún no cargó. Efecto: viaje + card abierta.
	function irAMiCaja() {
		const yo = session.username;
		if (!yo) {
			goto('/login?redirect=/mapa');
			return;
		}
		const p = ((ciudad.data ?? []) as Parcela[]).find(
			(x) => x.username.toLowerCase() === yo.toLowerCase()
		);
		if (p) {
			viaje = { ...p.plot };
			void elegirTerreno(p.username);
		} else {
			toast.show('error', 'Todavía no aparece tu caja en esta vista');
		}
	}

	let coincidentes = $derived(
		textoEnv && resultadoMapa ? resultadoMapa.resultados.map((r) => r.ocupante) : null
	);

	// Propósito: buscar en el servidor agrupado por caja (debounce 400ms).
	// Qué falla si: pisa una búsqueda nueva con una vieja. Efecto: panel + atenuado.
	async function buscarEnMapa() {
		const q = textoMapa.trim();
		clearTimeout(buscarTimer);
		if (!q) {
			textoEnv = '';
			resultadoMapa = null;
			errorMapa = null;
			return;
		}
		buscandoMapa = true;
		await new Promise((r) => {
			buscarTimer = setTimeout(r, 400);
		});
		if (textoMapa.trim() !== q) return;
		try {
			errorMapa = null;
			resultadoMapa = await worldApi.buscarMapa({ q, limit: 20 });
			textoEnv = q;
		} catch (e) {
			errorMapa = e instanceof Error ? e.message : 'No se pudo buscar.';
		} finally {
			buscandoMapa = false;
		}
	}

	function elegirCaja(r: { ocupante: string; plot: { x: number; y: number } | null }) {
		if (r.plot) viaje = { ...r.plot };
		elegirTerreno(r.ocupante);
	}

	let ordenadas = $derived(ordenarParcelas((ciudad.data ?? []) as Parcela[]));
	let visibles = $derived(filtrarParcelas((ciudad.data ?? []) as Parcela[], busqueda));

	// Propósito: al elegir terreno se abre la card del user; visitar
	// lleva a su casa (/user/:username o /grupo/:slug). Solo lectura pública.
	async function elegirTerreno(username: string) {
		filtroAutor = username;
		cardAbierta = true;
		datosTerreno = [];
		vecinas = [];
		try {
			datosTerreno = await worldApi.atributosDe(username);
		} catch {
			datosTerreno = [];
		}
		const p = ((ciudad.data ?? []) as Parcela[]).find((x) => x.username === username);
		if (p) {
			try {
				vecinas = await worldApi.vecinas(p.plot.x, p.plot.y);
			} catch {
				vecinas = [];
			}
		}
	}

	function cerrarCard() {
		cardAbierta = false;
		filtroAutor = null;
		datosTerreno = [];
		vecinas = [];
	}

	function visitar(username: string) {
		const p = ((ciudad.data ?? []) as Parcela[]).find((x) => x.username === username);
		if (p?.tipo === 'grupo') goto(`/grupo/${p.slug ?? username}`);
		else goto(`/user/${username}`);
	}

	function elegirIndice(i: number) {
		indiceLista = i;
		const p = visibles[i];
		if (p) elegirTerreno(p.username);
	}

	let elegido = $derived((ciudad.data ?? []).find((p) => p.username === filtroAutor) ?? null);

	// Propósito: al abrir con ?u=&g=&x=&y=&q= ubicar cámara y búsqueda.
	// Qué falla si: un parámetro inválido rompe la vista. Efecto: se ignora.
	function aplicarVistaInicial() {
		const v = parsearVistaMapa(page.url.searchParams);
		if (v.q) {
			textoMapa = v.q;
			void buscarEnMapa();
		}
		const destino = v.u ?? v.g;
		if (destino) {
			const p = ((ciudad.data ?? []) as Parcela[]).find(
				(x) => x.username.toLowerCase() === destino.toLowerCase()
			);
			if (p) {
				viaje = { ...p.plot };
				void elegirTerreno(p.username);
				return;
			}
		}
		if (v.x !== null && v.y !== null) viaje = { x: v.x, y: v.y };
	}

	// DIS-02: el buscador global del Shell ES el buscador del mapa (?q=).
	// Cuando cambia en la URL (lo escribe el Shell), se refleja acá y se busca.
	let qUrl = $derived(page.url.searchParams.get('q') ?? '');
	$effect(() => {
		if (qUrl !== textoMapa) {
			textoMapa = qUrl;
			void buscarEnMapa();
		}
	});

	$effect(() => {
		void filtroAutor;
		void viaje;
		void textoEnv;
		sincronizarUrl();
	});

	onMount(() => {
		void ciudad
			.load()
			.catch(() => {})
			.finally(() => {
				aplicarVistaInicial();
				urlLista = true;
				sincronizarUrl();
			});
		// MAPA-07: seguidos para resaltar + sugerencias por vive_en (solo con sesión).
		if (session.autenticado && session.username) {
			worldApi
				.seguidosDe(session.username, 200, 0)
				.then((r) => {
					seguidos = r.map((x) => x.username);
				})
				.catch(() => {
					seguidos = null;
				});
			worldApi
				.sugerencias()
				.then((r) => {
					sugerencias = r;
				})
				.catch(() => {
					sugerencias = [];
				});
		}
		const alTecla = (e: KeyboardEvent) => {
			const tag = (e.target as HTMLElement | null)?.tagName;
			const enCampo = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
			// DIS-08: "/" enfoca el buscador desde cualquier punto.
			if (e.key === '/' && !enCampo) {
				e.preventDefault();
				document.getElementById('buscador-mapa-global')?.focus();
				return;
			}
			if (enCampo) return;
			if (e.key === 'Escape' && cardAbierta) cerrarCard();
			else if (e.key === 'Enter' && indiceLista >= 0 && visibles[indiceLista]) {
				elegirTerreno(visibles[indiceLista].username);
			} else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
				e.preventDefault();
				elegirIndice(moverIndice(indiceLista, 1, visibles.length));
			} else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
				e.preventDefault();
				elegirIndice(moverIndice(indiceLista, -1, visibles.length));
			} else if (e.key === '+' || e.key === '=') {
				// DIS-08: zoom acercar (la cámara lo aplica vía evento).
				window.dispatchEvent(new CustomEvent('mapa:zoom', { detail: 1 }));
			} else if (e.key === '-' || e.key === '_') {
				window.dispatchEvent(new CustomEvent('mapa:zoom', { detail: -1 }));
			} else if (e.key === '0') {
				window.dispatchEvent(new CustomEvent('mapa:encuadrar'));
			}
		};
		window.addEventListener('keydown', alTecla);
		return () => window.removeEventListener('keydown', alTecla);
	});
</script>

<svelte:head><title>Mapa — Posta</title></svelte:head>

<div class="relative flex h-dvh flex-col overflow-hidden">
	<div class="relative z-10 mx-3 mt-2 flex flex-wrap items-center gap-2">
		<div role="tablist" aria-label="Vista del mapa" class="flex gap-1 rounded-md border border-ink-300 bg-paper-raised p-1">
			<button type="button" role="tab" aria-selected={vista === 'mapa'} class="cursor-pointer rounded px-3 py-1 font-bold {vista === 'mapa' ? 'bg-brand text-white' : 'text-ink-700'}" onclick={() => (vista = 'mapa')}>Mapa</button>
			<button type="button" role="tab" aria-selected={vista === 'lista'} class="cursor-pointer rounded px-3 py-1 font-bold {vista === 'lista' ? 'bg-brand text-white' : 'text-ink-700'}" onclick={() => (vista = 'lista')}>Lista</button>
		</div>
		{#if vista === 'lista'}
			<input
				id="buscador-mapa-global"
				type="search"
				bind:value={busqueda}
				placeholder="Buscar por nombre o bio…"
				aria-label="Buscar cajas por nombre, grupo o bio"
				class="min-w-0 flex-1 rounded-md border border-ink-300 bg-paper-raised px-3 py-1.5 text-body"
			/>
		{/if}
		<button type="button" class="cursor-pointer rounded-md border border-ink-300 bg-paper-raised px-3 py-1.5 text-body font-bold" onclick={copiarEnlace} aria-label="Copiar enlace de esta vista">
			Copiar enlace
		</button>
		<button type="button" class="cursor-pointer rounded-md border border-ink-300 bg-paper-raised px-3 py-1.5 text-body font-bold" onclick={explorar} aria-label="Explorar una caja al azar">
			Explorar
		</button>
		{#if session.autenticado}
			<button type="button" class="cursor-pointer rounded-md border border-ink-300 bg-paper-raised px-3 py-1.5 text-body font-bold" onclick={irAMiCaja}>
				Mi caja
			</button>
		{/if}
	</div>
	{#if vista === 'mapa'}
		<div class="absolute inset-0">
			<CiudadFondo
				parcelas={(ciudad.data ?? []) as Parcela[]}
				explorable
				seleccion={filtroAutor}
				coincidentes={coincidentes}
				seguidos={seguidos}
				viaje={viaje}
				onterreno={elegirTerreno}
				onvacio={cerrarCard}
				onvisitar={visitar}
				onvista={(r) => (rectVista = r)}
			/>
			<div class="absolute right-3 bottom-3 z-20">
				<Minimapa parcelas={(ciudad.data ?? []) as Parcela[]} visible={rectVista} onviaje={(p) => (viaje = p)} />
			</div>
			{#if textoEnv}
				<div class="absolute inset-x-3 top-2 z-20 mx-auto max-w-md rounded-md border border-ink-300 bg-paper-raised p-2 shadow-lg" role="status" aria-live="polite">
					{#if buscandoMapa}
						<p class="px-2 py-1 text-body">Buscando «{textoEnv}»…</p>
					{:else if errorMapa}
						<p class="px-2 py-1 text-body text-danger">{errorMapa}</p>
					{:else if resultadoMapa && resultadoMapa.resultados.length === 0}
						<p class="px-2 py-1 text-body">Sin resultados para «{textoEnv}». Probá quitar el filtro o buscar por nombre de usuario.</p>
					{:else if resultadoMapa}
						{#key textoEnv}
						<p class="dis07-rodillo px-2 py-1 text-caption font-bold">{contadorBusqueda(resultadoMapa.n_postas, resultadoMapa.n_cajas)}</p>
						{/key}
						<ul class="max-h-56 overflow-y-auto">
							{#each resultadoMapa.resultados as r (r.ocupante)}
								<li>
									<button type="button" class="w-full cursor-pointer rounded px-2 py-1 text-left hover:bg-paper" onclick={() => elegirCaja(r)}>
										<span class="font-bold">{r.ocupante}</span>
										<span class="ml-1 text-caption">{r.n_coincidencias === 1 ? '1 posta' : `${r.n_coincidencias} postas`}</span>
										{#if r.top_postas[0]}<span class="block truncate text-caption">— {r.top_postas[0].titulo}</span>{/if}
									</button>
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			{/if}
			{#if cardAbierta && elegido}
				{#key filtroAutor}
				<div class="dis07-destello pointer-events-none absolute inset-0 z-10" aria-hidden="true"></div>
				{/key}
				<CasaCard parcela={elegido} atributos={datosTerreno} vecinas={vecinas} oncerrar={cerrarCard} onsaltar={elegirTerreno} />
			{/if}
			{#if session.autenticado && sugerencias.length > 0}
				<div class="absolute bottom-3 left-3 z-20 max-w-64 rounded-xl border border-ink-300 bg-paper-raised p-2 shadow-lg" aria-label="Cajas sugeridas">
					<p class="px-1 text-caption font-bold text-ink-700">Sugeridas por tu zona</p>
					<ul class="mt-1 flex flex-col gap-1">
						{#each sugerencias.slice(0, 5) as s (s.username)}
							<li>
								<button type="button" class="w-full cursor-pointer truncate rounded px-2 py-1 text-left text-body font-bold hover:bg-paper" onclick={() => { viaje = { ...s.plot }; void elegirTerreno(s.username); }}>
									{s.username}
								</button>
							</li>
						{/each}
					</ul>
				</div>
			{/if}
		</div>
	{:else}
		<div class="relative z-10 mx-3 mt-2 flex-1 overflow-y-auto pb-24" role="tabpanel" aria-label="Lista de cajas">
			{#if cardAbierta && elegido}
				<CasaCard parcela={elegido} atributos={datosTerreno} vecinas={vecinas} oncerrar={cerrarCard} onsaltar={elegirTerreno} />
			{/if}
			{#if ciudad.loading}
				<EstadoVista cargando={true} error={null} vacio={false} tituloVacio="" textoVacio="">
					<span></span>
				</EstadoVista>
			{:else if ciudad.error}
				<EstadoVista
					cargando={false}
					error={ciudad.error?.message ?? ERRORES.carga}
					vacio={false}
					tituloVacio=""
					textoVacio=""
					onreintentar={() => ciudad.reload()}
				>
					<span></span>
				</EstadoVista>
			{:else if ordenadas.length === 0}
				<EstadoVista
					cargando={false}
					error={null}
					vacio={true}
					tituloVacio="Ciudad en trazado"
					textoVacio="La ciudad recién se está trazando: todavía no hay cajas. Registrate y la tuya aparece acá."
				>
					<span></span>
				</EstadoVista>
			{:else if visibles.length === 0}
				<EstadoVista
					cargando={false}
					error={null}
					vacio={true}
					tituloVacio="Sin resultados"
					textoVacio="Sin resultados para «{busqueda}». Probá quitar el filtro."
				>
					<span></span>
				</EstadoVista>
			{:else}
				<p class="mb-2 text-caption text-ink-700" role="status">{visibles.length} {visibles.length === 1 ? 'caja' : 'cajas'} (flechas para moverte, Enter para abrir)</p>
				<ul class="flex flex-col gap-2">
					{#each visibles as p, i (p.username)}
						<li>
							<button
								type="button"
								aria-current={filtroAutor === p.username ? 'true' : undefined}
								class="w-full cursor-pointer rounded-md border bg-paper-raised p-3 text-left {i === indiceLista ? 'border-brand ring-2 ring-brand' : 'border-ink-300'}"
								onclick={() => elegirIndice(i)}
								ondblclick={() => visitar(p.username)}
							>
								<span class="font-bold text-ink-900">{p.tipo === 'grupo' ? (p.nombre?.trim() ? p.nombre : p.username) : p.username}</span>
								{#if p.tipo_cuenta === 'empresa'}
									<span class="ml-1 rounded-full bg-brand px-1.5 py-0.5 text-caption font-bold text-white">Empresa</span>
								{/if}
								{#if p.tipo === 'grupo'}
									<span class="ml-1 rounded-full bg-ink-900 px-1.5 py-0.5 text-caption font-bold text-white">Grupo</span>
								{/if}
								{#if p.bio}<span class="block truncate text-caption text-ink-700">{p.bio}</span>{/if}
								<span class="block text-caption text-ink-700">{p.n_postas === 1 ? '1 posta' : `${p.n_postas} postas`}</span>
							</button>
						</li>
					{/each}
				</ul>
			{/if}
		</div>
	{/if}

	{#if vista === 'mapa' && ciudad.loading}
		<EstadoVista cargando={true} error={null} vacio={false} tituloVacio="" textoVacio="">
			<span></span>
		</EstadoVista>
	{:else if vista === 'mapa' && ciudad.error}
		<EstadoVista
			cargando={false}
			error={ciudad.error?.message ?? ERRORES.carga}
			vacio={false}
			tituloVacio=""
			textoVacio=""
			onreintentar={() => ciudad.reload()}
		>
			<span></span>
		</EstadoVista>
	{:else}
		<!-- Sin hint permanente: el mapa se explora tocando (la card explica sola). -->
	{/if}
</div>
