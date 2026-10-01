
<script lang="ts">
	/**
	 * @component Page
	 * @description Mapa UI-06: ciudad explorable con zonas AI/AC/AD, CI/CC/CD,
	 *              BI/BC/BD. Buscador con chips y sugerencias, panel de
	 *              resultados 320px (Mapa|Lista), panel de caja 360px, minimapa
	 *              con coordenadas, controles de zoom y hoja inferior en celular.
	 */
	import { onMount } from 'svelte';
	import { goto, replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import { createResource } from '$lib/core/async.svelte';
	import { worldApi, type Parcela } from '$lib/features/world/api';
	import { ERRORES } from '$lib/voz/mensajes';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import { categorias } from '$lib/stores/categorias.svelte';
	import { zonas } from '$lib/stores/zonas.svelte';
	import { contadorBusqueda, type BusquedaMapa } from '$lib/features/world/busquedaMapa';
	import { filtrarParcelas } from '$lib/features/world/navegacion';
	import { elegirAlAzar } from '$lib/features/world/exploracion';
	import CiudadFondo from '$lib/features/world/CiudadFondo.svelte';
	import Minimapa from '$lib/features/world/Minimapa.svelte';
	import EstadoVista from '$lib/design-system/primitives/EstadoVista.svelte';
	import Icono from '$lib/design-system/primitives/Icono.svelte';
	import BuscadorMapa from './BuscadorMapa.svelte';
	import PanelResultados from './PanelResultados.svelte';
	import PanelCaja, { type Reciente } from './PanelCaja.svelte';
	import ControlesMapa from './ControlesMapa.svelte';
	import {
		agruparSugerencias,
		construirQueryCompleta,
		filtrarPorSegmento,
		parsearVistaCompleta,
		type Segmento
	} from './vista';

	const ciudad = createResource(worldApi.plots);

	let texto = $state('');
	let textoEnv = $state('');
	let segmento = $state<Segmento>('todo');
	let categoria = $state('');
	let zonaSel = $state('');
	let attrClave = $state('');
	let attrValor = $state('');
	let resultado = $state<BusquedaMapa | null>(null);
	let buscando = $state(false);
	let errorBusqueda: string | null = $state(null);
	let cajaSel: string | null = $state(null);
	let cajaResaltada: string | null = $state(null);
	let vista: 'mapa' | 'lista' = $state('mapa');
	let indiceLista = $state(-1);
	let panelColapsado = $state(false);
	let hojaAbierta = $state(false);
	let viaje: { x: number; y: number } | null = $state(null);
	let rectVista = $state<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
	let zoom = $state(1);
	let zonaError: string | null = $state(null);
	let compartirAbierto = $state(false);
	let enlaceVista = $state('');
	let urlLista = $state(false);
	let esCelular = $state(false);
	let buscarTimer: ReturnType<typeof setTimeout> | undefined;

	// Detalle de la caja seleccionada.
	let perfil = $state<{ nombre: string | null; foto_url: string | null; bio: string | null; insignia: string | null; privada: boolean } | null>(null);
	let atributos: Array<{ clave: string; valor: string }> = $state([]);
	let recientes: Reciente[] = $state([]);
	let vecinas: Parcela[] = $state([]);
	let claves: Array<{ clave: string; terrenos: number }> = $state([]);
	let valores: Array<{ valor: string; terrenos: number }> = $state([]);

	let parcelas = $derived((ciudad.data ?? []) as Parcela[]);
	let porSegmento = $derived(filtrarPorSegmento(parcelas, segmento));
	let coincidentes = $derived(textoEnv && resultado ? resultado.resultados.map((r) => r.ocupante) : null);
	let visiblesLista = $derived(filtrarParcelas(porSegmento, textoEnv || texto));
	let suger = $derived(
		agruparSugerencias(
			texto,
			porSegmento,
			(resultado?.resultados ?? []).flatMap((r) => r.top_postas.map((t) => ({ ocupante: r.ocupante, titulo: t.titulo })))
		)
	);
	let centroVista = $derived(
		rectVista ? { x: Math.round((rectVista.x0 + rectVista.x1) / 2), y: Math.round((rectVista.y0 + rectVista.y1) / 2) } : null
	);
	let hayBusqueda = $derived(textoEnv !== '' || categoria !== '' || zonaSel !== '' || attrClave !== '');
	let elegida = $derived(cajaSel ? (parcelas.find((p) => p.username === cajaSel) ?? null) : null);
	let esPropia = $derived.by(() => {
		if (cajaSel === null || !session.autenticado) return false;
		const yo: string = session.username;
		const caja: string = cajaSel;
		return yo !== '' && yo.toLowerCase() === caja.toLowerCase();
	});
	let resultadosPanel = $derived(
		(resultado?.resultados ?? []).map((r) => {
			const p = parcelas.find((x) => x.username === r.ocupante);
			return {
				ocupante: r.ocupante,
				n_coincidencias: r.n_coincidencias,
				titulo: r.top_postas[0]?.titulo ?? null,
				contexto: p?.bio ? `${p.bio.slice(0, 60)}` : null,
				foto_url: p?.foto_url ?? null
			};
		})
	);

	// Propósito: URL ?x&y&z&q&caja compartible sin llenar el historial.
	function sincronizarUrl() {
		if (!urlLista) return;
		replaceState(`/mapa${construirQueryCompleta({ x: viaje?.x ?? centroVista?.x ?? null, y: viaje?.y ?? centroVista?.y ?? null, z: zoom, q: textoEnv || null, caja: cajaSel })}`, {});
	}

	// Propósito: buscar agrupado por caja con debounce y cancelación blanda.
	async function buscar(ya = false) {
		clearTimeout(buscarTimer);
		const q = texto.trim();
		const f = { categoria, zona: zonaSel, clave: attrClave, valor: attrValor };
		const sinNada = !q && !f.categoria && !f.zona && !f.clave;
		if (sinNada) {
			textoEnv = '';
			resultado = null;
			errorBusqueda = null;
			sincronizarUrl();
			return;
		}
		if (!ya) await new Promise((r) => (buscarTimer = setTimeout(r, 400)));
		if (texto.trim() !== q) return;
		buscando = true;
		const marca = `${q}|${f.categoria}|${f.zona}|${f.clave}|${f.valor}`;
		try {
			errorBusqueda = null;
			const r = await worldApi.buscarMapa({ q: q || undefined, categoria: f.categoria || undefined, zona: f.zona || undefined, clave: f.clave || undefined, valor: f.valor || undefined, limit: 20 });
			if (texto.trim() === q) {
				resultado = r;
				textoEnv = q || `${f.categoria || f.zona || f.clave || 'filtro'}`;
				void marca;
			}
		} catch (e) {
			errorBusqueda = e instanceof Error ? e.message : 'No se pudo buscar.';
		} finally {
			buscando = false;
		}
		sincronizarUrl();
	}

	function quitarFiltros() {
		texto = '';
		categoria = '';
		zonaSel = '';
		attrClave = '';
		attrValor = '';
		valores = [];
		void buscar(true);
	}

	async function cargarValores(clave: string) {
		attrClave = clave;
		attrValor = '';
		if (!clave) {
			valores = [];
			return;
		}
		try {
			valores = await worldApi.valoresMapa(clave);
		} catch {
			valores = [];
		}
	}

	// Propósito: abrir la caja sin traer datos privados si es privada.
	async function elegirCaja(username: string) {
		cajaSel = username;
		hojaAbierta = true;
		perfil = null;
		atributos = [];
		recientes = [];
		sincronizarUrl();
		const p = parcelas.find((x) => x.username === username);
		if (p?.privada) {
			perfil = { nombre: null, foto_url: null, bio: null, insignia: 'Privada', privada: true };
			return;
		}
		try {
			const perf = await worldApi.perfilDe(username);
			if (cajaSel !== username) return;
			perfil = {
				nombre: perf.username,
				foto_url: perf.foto_url,
				bio: perf.bio,
				insignia: perf.tipo_cuenta === 'empresa' ? 'Empresa' : p?.tipo === 'grupo' ? 'Grupo' : null,
				privada: !!perf.privado
			};
			if (perf.privado) return;
			const [attrs, feed] = await Promise.all([
				worldApi.atributosDe(username).catch(() => []),
				worldApi.feed(3, 0, { autor: username }).catch(() => [])
			]);
			if (cajaSel !== username) return;
			atributos = attrs.filter((a) => a.visible !== false).map((a) => ({ clave: a.clave, valor: a.valor }));
			recientes = feed.map((f) => ({ id: f.id, titulo: f.titulo }));
		} catch {
			if (cajaSel === username)
				perfil = { nombre: null, foto_url: p?.foto_url ?? null, bio: p?.bio ?? null, insignia: null, privada: false };
		}
		if (p) {
			try {
				vecinas = await worldApi.vecinas(p.plot.x, p.plot.y);
			} catch {
				vecinas = [];
			}
		}
	}

	function cerrarCaja() {
		cajaSel = null;
		perfil = null;
		hojaAbierta = false;
		sincronizarUrl();
	}

	function viajarA(username: string) {
		const p = parcelas.find((x) => x.username === username);
		if (p?.plot) viaje = { ...p.plot };
		void elegirCaja(username);
	}

	// Propósito: mover el foco por la lista con flechas (teclado total).
	function moverEnLista(delta: 1 | -1) {
		if (!visiblesLista.length) return;
		indiceLista = (indiceLista + delta + visiblesLista.length) % visiblesLista.length;
		const p = visiblesLista[indiceLista];
		if (p) cajaResaltada = p.username;
	}

	// Propósito: Explorar viaja a una caja al azar de la búsqueda (o todas).
	function explorar() {
		const base = coincidentes ? parcelas.filter((p) => coincidentes?.includes(p.username)) : porSegmento;
		const p = elegirAlAzar(base);
		if (!p) {
			toast.show('error', 'No hay cajas para explorar en esta vista');
			return;
		}
		viajarA(p.username);
	}

	// Propósito: Mi caja vuela a la propia; visitante va a crear cuenta.
	function irAMiCaja() {
		if (!session.autenticado) {
			goto('/register?redirect=/mapa');
			return;
		}
		const yo: string = session.username;
		if (yo === '') {
			goto('/register?redirect=/mapa');
			return;
		}
		const p = parcelas.find((x) => x.username.toLowerCase() === yo.toLowerCase());
		if (p) viajarA(p.username);
		else toast.show('error', 'Todavía no aparece tu caja en esta vista');
	}

	function irAMensaje() {
		if (!session.autenticado || !cajaSel) {
			goto(`/login?redirect=/mapa${construirQueryCompleta({ q: textoEnv || null, caja: cajaSel })}`);
			return;
		}
		goto(`/mensajes?para=${encodeURIComponent(cajaSel)}`);
	}

	function irAPerfil() {
		if (!cajaSel) return;
		const p = parcelas.find((x) => x.username === cajaSel);
		goto(p?.tipo === 'grupo' ? `/grupo/${p.slug ?? cajaSel}` : `/user/${cajaSel}`);
	}

	function abrirCompartir() {
		sincronizarUrl();
		enlaceVista = window.location.href;
		compartirAbierto = true;
	}

	// Propósito: copiar el enlace de la vista actual (?x&y&z&q&caja).
	async function copiarEnlace() {
		try {
			await navigator.clipboard.writeText(enlaceVista || window.location.href);
			toast.show('success', 'Enlace copiado');
			compartirAbierto = false;
		} catch {
			toast.show('error', 'No se pudo copiar el enlace');
		}
	}

	function aplicarVistaInicial() {
		const v = parsearVistaCompleta(page.url.searchParams);
		if (v.q) {
			texto = v.q;
			void buscar(true);
		}
		if (v.caja) {
			const p = parcelas.find((x) => x.username.toLowerCase() === (v.caja as string).toLowerCase());
			if (p) {
				viaje = { ...p.plot };
				void elegirCaja(p.username);
				return;
			}
		}
		if (v.x !== null && v.y !== null) viaje = { x: v.x, y: v.y };
		if (v.z !== null) zoom = Math.min(2.5, Math.max(0.5, v.z));
	}

	let qUrl = $derived(page.url.searchParams.get('q') ?? '');
	$effect(() => {
		if (urlLista && qUrl !== texto) {
			texto = qUrl;
			void buscar(true);
		}
	});
	$effect(() => {
		void cajaSel;
		void viaje;
		void textoEnv;
		void zoom;
		sincronizarUrl();
	});

	onMount(() => {
		const mq = window.matchMedia('(max-width: 639px)');
		esCelular = mq.matches;
		const alCambio = (e: MediaQueryListEvent) => (esCelular = e.matches);
		mq.addEventListener('change', alCambio);
		worldApi.clavesMapa().then((c) => (claves = c)).catch(() => (claves = []));
		void ciudad
			.load()
			.catch((e) => (zonaError = e instanceof Error ? e.message : ERRORES.carga))
			.finally(() => {
				aplicarVistaInicial();
				urlLista = true;
				sincronizarUrl();
			});
		const alTecla = (e: KeyboardEvent) => {
			const tag = (e.target as HTMLElement | null)?.tagName;
			const enCampo = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
			if (e.key === '/' && !enCampo) {
				e.preventDefault();
				document.getElementById('buscador-mapa')?.focus();
				return;
			}
			if (enCampo) return;
			if (e.key === 'Escape') {
				if (compartirAbierto) compartirAbierto = false;
				else if (cajaSel) cerrarCaja();
			} else if (e.key === 'Enter' && indiceLista >= 0 && visiblesLista[indiceLista]) {
				viajarA(visiblesLista[indiceLista].username);
			} else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
				e.preventDefault();
				moverEnLista(1);
			} else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
				e.preventDefault();
				moverEnLista(-1);
			} else if (e.key === '+' || e.key === '=') zoom = Math.min(2.5, zoom + 0.2);
			else if (e.key === '-' || e.key === '_') zoom = Math.max(0.5, zoom - 0.2);
			else if (e.key === '0') window.dispatchEvent(new CustomEvent('mapa:encuadrar'));
		};
		window.addEventListener('keydown', alTecla);
		return () => {
			mq.removeEventListener('change', alCambio);
			window.removeEventListener('keydown', alTecla);
		};
	});
</script>

<svelte:head><title>Mapa — Posta</title></svelte:head>

<div class="relative flex h-dvh flex-col overflow-hidden" aria-label="Mapa de la ciudad">
	{#if zonaError}
		<div class="z-nav flex items-center justify-center gap-2 bg-danger-soft px-3 py-1.5 text-body" role="alert">
			<span>No pudimos cargar esta zona.</span>
			<button type="button" class="cursor-pointer font-bold underline" onclick={() => { zonaError = null; ciudad.reload(); }}>Reintentar</button>
		</div>
	{/if}

	<div class="pointer-events-none absolute inset-x-0 top-0 z-nav flex items-start justify-between gap-2 p-2 md:p-3">
		<!-- AI -->
		<div class="pointer-events-auto" aria-label="Mi caja">
			<button type="button" aria-label={session.autenticado ? 'Ir a mi caja' : 'Crear mi caja'} title={session.autenticado ? 'Mi caja' : 'Crear mi caja'} class="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-ink-300 bg-paper-raised text-xl shadow-md" onclick={irAMiCaja}><Icono nombre="House" /></button>
		</div>
		<!-- AC -->
		<div class="pointer-events-auto min-w-0 flex-1 justify-center {esCelular ? 'flex' : 'flex'}" aria-label="Buscador del mapa">
			<BuscadorMapa
				texto={texto}
				segmento={segmento}
				categoria={categoria}
				zona={zonaSel}
				attrClave={attrClave}
				attrValor={attrValor}
				categorias={categorias.list.map((c) => ({ slug: c.slug, nombre: c.label_es }))}
				zonas={zonas.list.map((z) => ({ code: z.code, name: z.name }))}
				claves={claves}
				valores={valores}
				sugerPersonas={suger.personas}
				sugerPostas={suger.postas}
				ontexto={(v) => { texto = v; void buscar(); }}
				onsegmento={(v) => { segmento = v; }}
				oncategoria={(v) => { categoria = v; void buscar(true); }}
				onzona={(v) => { zonaSel = v; void buscar(true); }}
				onattr={(c, v) => { if (v === '' && c !== attrClave) void cargarValores(c); else { attrValor = v; void buscar(true); } }}
				onbuscar={() => buscar(true)}
				onelegirPersona={viajarA}
				onelegirPosta={viajarA}
				onelegirAtributo={(c, v) => { attrClave = c; attrValor = v; void buscar(true); }}
				onquitarFiltros={quitarFiltros}
			/>
		</div>
		<!-- AD -->
		<div class="pointer-events-auto flex gap-1.5" aria-label="Acciones de vista">
			<button type="button" aria-label="Compartir esta vista" class="cursor-pointer rounded-lg border border-ink-300 bg-paper-raised px-3 py-2 text-body font-bold shadow-md" onclick={abrirCompartir}>Compartir</button>
		</div>
	</div>

	<div class="relative flex-1">
		<CiudadFondo
			parcelas={porSegmento}
			explorable
			seleccion={cajaSel}
			coincidentes={coincidentes}
			seguidos={null}
			viaje={viaje}
			onterreno={viajarA}
			onvacio={cerrarCaja}
			onvisitar={irAPerfil}
			onvista={(r) => (rectVista = r)}
		/>

		{#if ciudad.loading}
			<div class="absolute inset-0 z-mapa-overlay flex flex-col items-center justify-center gap-2 bg-paper" role="status" aria-live="polite">
				<p class="text-body">Armando la ciudad…</p>
			</div>
		{/if}

		<!-- CI: panel de resultados -->
		{#if hayBusqueda && !esCelular}
			<div class="pointer-events-none absolute top-40 left-3 z-mapa-overlay md:top-36" aria-label="Zona de resultados">
				<PanelResultados
					total={resultado?.n_postas ?? 0}
					nCajas={resultado?.n_cajas ?? 0}
					resultados={resultadosPanel}
					modo={vista}
					colapsado={panelColapsado}
					cajaResaltada={cajaResaltada}
					onmodo={(m) => (vista = m)}
					oncolapsar={(v) => (panelColapsado = v)}
					onhover={(u) => (cajaResaltada = u)}
					onelegir={viajarA}
					onquitarFiltros={quitarFiltros}
				/>
			</div>
		{/if}
		{#if buscando}
			<p class="absolute top-16 left-1/2 z-mapa-overlay -translate-x-1/2 rounded bg-paper-raised px-2 py-1 text-caption shadow" role="status">Buscando…</p>
		{/if}
		{#if errorBusqueda}
			<p class="absolute top-16 left-1/2 z-mapa-overlay -translate-x-1/2 rounded bg-danger-soft px-2 py-1 text-caption shadow" role="alert">{errorBusqueda}</p>
		{/if}

		<!-- CD: panel de la caja -->
		{#if cajaSel && perfil && !esCelular}
			<div class="pointer-events-none absolute top-40 right-3 z-mapa-overlay md:top-36">
				<PanelCaja
					username={cajaSel}
					nombre={perfil.nombre ?? elegida?.nombre ?? null}
					foto_url={perfil.foto_url}
					bio={perfil.bio}
					insignia={perfil.insignia}
					privada={perfil.privada}
					atributos={atributos}
					recientes={recientes}
					esPropia={esPropia}
					visitante={!session.autenticado}
					oncerrar={cerrarCaja}
					onmensaje={irAMensaje}
					onperfil={irAPerfil}
					onposta={(id) => goto(`/postas/${id}`)}
					onsolicitar={irAMensaje}
				/>
			</div>
		{/if}

		<!-- BI: minimapa + coordenadas -->
		{#if !esCelular}
			<div class="absolute bottom-3 left-3 z-mapa-overlay flex flex-col gap-1" aria-label="Minimapa y posición">
				<Minimapa parcelas={porSegmento} visible={rectVista} onviaje={(p) => (viaje = p)} />
				{#if centroVista}
					<p class="rounded bg-paper-raised px-1.5 py-0.5 text-caption shadow" aria-live="polite">x {centroVista.x} · y {centroVista.y}</p>
				{/if}
			</div>
		{/if}

		<!-- BD: controles -->
		<div class="absolute right-3 bottom-3 z-mapa-overlay" aria-label="Zona de controles">
			<ControlesMapa
				zoom={zoom}
				compacto={esCelular}
				onzoom={(d) => { zoom = Math.min(2.5, Math.max(0.5, zoom + d * 0.2)); window.dispatchEvent(new CustomEvent('mapa:zoom', { detail: d })); }}
				oncentrar={irAMiCaja}
				onexplorar={explorar}
				onfullscreen={() => document.querySelector('[aria-label="Mapa de la ciudad"]')?.requestFullscreen?.().catch(() => toast.show('error', 'No se pudo abrir pantalla completa'))}
			/>
		</div>

		<!-- Modo lista en escritorio -->
		{#if vista === 'lista' && hayBusqueda && !esCelular}
			<div class="absolute inset-x-[21rem] top-40 bottom-3 z-mapa-overlay overflow-y-auto rounded-xl border border-ink-300 bg-paper p-2 md:top-36" role="tabpanel" aria-label="Lista de cajas">
				{#if visiblesLista.length === 0}
					<div class="flex flex-col items-center gap-2 px-4 py-6 text-center" role="status">
						<p class="font-bold">Sin resultados</p>
						<p class="text-caption">Sin coincidencias en esta zona: probá quitar el filtro o buscar por nombre de usuario.</p>
						<button type="button" class="cursor-pointer rounded-md bg-brand px-3 py-1.5 text-body font-bold text-white" onclick={quitarFiltros}>Quitar filtros</button>
					</div>
				{:else}
				<p class="px-2 py-1 text-caption" role="status">{visiblesLista.length} {visiblesLista.length === 1 ? 'caja' : 'cajas'} (flechas para moverte, Enter para abrir)</p>
				<ul class="flex flex-col gap-1.5">
					{#each visiblesLista as p, i (p.username)}
						<li>
							<button type="button" aria-current={cajaSel === p.username ? 'true' : undefined} class="w-full cursor-pointer rounded-md border bg-paper-raised p-2 text-left {i === indiceLista ? 'border-brand ring-2 ring-brand' : 'border-ink-300'}" onclick={() => { indiceLista = i; viajarA(p.username); }}>
								<span class="font-bold">{p.username}</span>
								<span class="ml-1 text-caption">{p.n_postas === 1 ? '1 posta' : `${p.n_postas} postas`}</span>
								{#if p.bio}<span class="block truncate text-caption">{p.bio}</span>{/if}
							</button>
						</li>
					{/each}
				</ul>
				{/if}
			</div>
		{/if}
	</div>

	<!-- BC: barra de estado -->
	<div class="z-nav border-t border-ink-300 bg-paper-raised" aria-label="Estado de la zona">
		{#if buscando}
			<div class="h-0.5 animate-pulse bg-brand" aria-hidden="true"></div>
			<p class="px-3 py-1 text-caption" role="status">Cargando zona…</p>
		{:else if hayBusqueda && resultado}
			<p class="px-3 py-1 text-caption" role="status">{contadorBusqueda(resultado.n_postas, resultado.n_cajas)}</p>
		{:else}
			<p class="px-3 py-1 text-caption">{parcelas.length} {parcelas.length === 1 ? 'caja' : 'cajas'} en la ciudad</p>
		{/if}
	</div>

	<!-- Celular: hoja inferior -->
	{#if esCelular && (hayBusqueda || cajaSel)}
		<div class="z-nav border-t border-ink-300 bg-paper-raised" aria-label="Hoja de resultados">
			<button type="button" aria-expanded={hojaAbierta} aria-label={hojaAbierta ? 'Colapsar hoja' : 'Expandir hoja'} class="flex w-full cursor-pointer items-center justify-between px-4 py-2.5" onclick={() => (hojaAbierta = !hojaAbierta)}>
				<span class="min-h-11 font-bold">{cajaSel ? `Caja de @${cajaSel}` : `${resultado?.n_postas ?? 0} resultados`} {hojaAbierta ? '▼' : '▲'}</span>
			</button>
			{#if hojaAbierta}
				<div class="max-h-[45dvh] overflow-y-auto px-3 pb-4">
					{#if cajaSel && perfil}
						<PanelCaja
							username={cajaSel}
							nombre={perfil.nombre ?? elegida?.nombre ?? null}
							foto_url={perfil.foto_url}
							bio={perfil.bio}
							insignia={perfil.insignia}
							privada={perfil.privada}
							atributos={atributos}
							recientes={recientes}
							esPropia={esPropia}
							visitante={!session.autenticado}
							oncerrar={cerrarCaja}
							onmensaje={irAMensaje}
							onperfil={irAPerfil}
							onposta={(id) => goto(`/postas/${id}`)}
							onsolicitar={irAMensaje}
						/>
					{:else}
						<ul class="flex flex-col gap-1.5">
							{#each resultadosPanel as r (r.ocupante)}
								<li>
									<button type="button" class="w-full cursor-pointer rounded-md border border-ink-300 p-2 text-left" onclick={() => viajarA(r.ocupante)}>
										<span class="font-bold">{r.ocupante}</span>
										{#if r.titulo}<span class="block truncate text-caption">— {r.titulo}</span>{/if}
									</button>
								</li>
							{/each}
						</ul>
					{/if}
					{#if vecinas.length > 0}
						<p class="pt-2 text-caption font-bold">Vecinas</p>
						<div class="flex flex-wrap gap-1.5 pt-1">
							{#each vecinas as v (v.username)}
								<button type="button" class="cursor-pointer rounded-full border border-ink-300 px-2 py-1 text-caption" onclick={() => viajarA(v.username)}>@{v.username}</button>
							{/each}
						</div>
					{/if}
				</div>
			{/if}
		</div>
	{/if}

	<!-- Capa: modal compartir vista -->
	{#if compartirAbierto}
		<div class="fixed inset-0 z-hoja flex items-center justify-center bg-black/50" role="dialog" aria-modal="true" aria-label="Compartir vista">
			<div class="w-80 rounded-xl bg-paper-raised p-4 shadow-xl">
				<h2 class="font-bold">Compartir vista</h2>
				<p class="break-all pt-2 text-caption">{enlaceVista}</p>
				<div class="flex justify-end gap-2 pt-3">
					<button type="button" class="cursor-pointer rounded-md border border-ink-300 px-3 py-1.5" onclick={() => (compartirAbierto = false)}>Cerrar</button>
					<button type="button" class="cursor-pointer rounded-md bg-brand px-3 py-1.5 font-bold text-white" onclick={copiarEnlace}>Copiar enlace</button>
				</div>
			</div>
		</div>
	{/if}
</div>
