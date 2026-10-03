<!--
TYPE: Functional
ROLE: Pantalla /mapa (UI-11): lienzo, columna de resultados y controles mínimos.
RESPONSIBILITY: Leer ?q/?attr/?caja de la URL (buscador del header) y mostrar ciudad.
-->
<script lang="ts">
	/**
	 * @component Page
	 * @description Mapa UI-11: el buscador vive en el header; la página solo
	 * lee ?q/?attr/?caja, atenúa no coincidentes al 35 % y muestra la
	 * columna de 320 px en flujo, sin piezas de mas (card No hacer).
	 * 
	 */
	import { onMount } from 'svelte';
	import { goto, pushState, replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import { createResource } from '$lib/core/async.svelte';
	import { worldApi, type Parcela } from '$lib/features/world/api';
	import { session } from '$lib/stores/session.svelte';
	import { puedeTraerDatosCuenta } from '$lib/features/world/tarjetaCuenta';
	import { ERRORES } from '$lib/voz/mensajes';
	import type { BusquedaMapa, ResultadoCaja } from '$lib/features/world/busquedaMapa';
	import CiudadFondo from '$lib/features/world/CiudadFondo.svelte';
	import TarjetaCuenta from '$lib/features/world/TarjetaCuenta.svelte';
	import PanelResultados from './PanelResultados.svelte';
	import ControlesMapa from './ControlesMapa.svelte';
	import { construirQueryCompleta, mostrarMiCubo, parsearVistaCompleta } from './vista';

	const ciudad = createResource(worldApi.plots);

	let resultado = $state<BusquedaMapa | null>(null);
	let cajaSel: string | null = $state(null);
	let cajaResaltada: string | null = $state(null);
	let viaje: { x: number; y: number } | null = $state(null);
	let rectVista = $state<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
	let zoom = $state(1);
	let urlLista = $state(false);
	let esCelular = $state(false);
	let hojaAbierta = $state(false);

	let perfil = $state<{ nombre: string | null; foto_url: string | null; bio: string | null; insignia: string | null; privada: boolean } | null>(null);

	let parcelas = $derived((ciudad.getData() ?? []) as Parcela[]);
	let vista = $derived(parsearVistaCompleta(page.url.searchParams));
	let q = $derived(vista.q ?? '');
	let attr = $derived(vista.attr ?? '');
	let hayBusqueda = $derived(q !== '' || attr !== '');
	let coincidentes = $derived(resultado !== null ? resultado.resultados.map((r) => r.ocupante) : null);
	let elegida = $derived(cajaSel ? (parcelas.find((p) => p.username === cajaSel) ?? null) : null);
	let resultadosPanel = $derived(
		(resultado?.resultados ?? []).map((r: ResultadoCaja) => {
			const p = parcelas.find((x) => x.username === r.ocupante);
			return {
				ocupante: r.ocupante,
				n_coincidencias: r.n_coincidencias,
				titulo: r.top_postas[0]?.titulo ?? null,
				contexto: p?.bio ? p.bio.slice(0, 60) : null,
				foto_url: p?.foto_url ?? null
			};
		})
	);
	let ladoTarjetaSel = $derived.by(() => {
		if (!elegida || !rectVista) return 'derecha' as const;
		const cx = (rectVista.x0 + rectVista.x1) / 2;
		return elegida.plot.x >= cx ? ('izquierda' as const) : ('derecha' as const);
	});
	let miPlot = $derived(
		session.getAutenticado()
			? (parcelas.find((p) => p.username.toLowerCase() === session.getUsername().toLowerCase()) ?? null)
			: null
	);
	// Propósito: LocateFixed solo con sesión y cubo propio fuera de pantalla.
	let verMiCubo = $derived(mostrarMiCubo(session.getAutenticado(), miPlot?.plot ?? null, rectVista));

	const sincronizarUrl = (esSeleccion = false) => {
		if (!urlLista) return;
		const url = `/mapa${construirQueryCompleta({ x: viaje?.x ?? null, y: viaje?.y ?? null, z: zoom, q: q || null, attr: attr || null, caja: cajaSel })}`;
		if (esSeleccion) pushState(url, {});
		else replaceState(url, {});
	}

	// Propósito: buscar lo que pide la URL (el header escribe ?q=) sin campo propio.
	const buscarPorUrl = async () => {
		if (!hayBusqueda) {
			resultado = null;
			return;
		}
		try {
			let params: { q?: string; clave?: string; valor?: string; limit: number } = { limit: 20 };
			if (q) params.q = q;
			if (attr) {
				const [c, ...resto] = attr.split(':');
				params.clave = c;
				if (resto.length) params.valor = resto.join(':');
			}
			resultado = await worldApi.buscarMapa(params);
		} catch {
			resultado = null;
		}
	}

	// Propósito: abrir la cuenta sin traer datos privados si es privada.
	const elegirCaja = async (username: string) => {
		cajaSel = username;
		hojaAbierta = true;
		perfil = null;
		sincronizarUrl(true);
		const p = parcelas.find((x) => x.username === username);
		if (!puedeTraerDatosCuenta(p?.privada ?? false)) {
			perfil = { nombre: null, foto_url: null, bio: null, insignia: null, privada: true };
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
		} catch {
			if (cajaSel === username)
				perfil = { nombre: null, foto_url: p?.foto_url ?? null, bio: p?.bio ?? null, insignia: null, privada: false };
		}
	}

	const cerrarCaja = () => {
		cajaSel = null;
		perfil = null;
		hojaAbierta = false;
		sincronizarUrl();
	}

	const viajarA = (username: string) => {
		const p = parcelas.find((x) => x.username === username);
		if (p?.plot) viaje = { ...p.plot };
		void elegirCaja(username);
	}

	// Propósito: teclado total sin controles visibles (flechas/Enter/Esc/+/-/0//).
	let indiceResaltado = $state(-1);
	const moverResaltado = (delta: 1 | -1) => {
		if (!resultadosPanel.length) return;
		indiceResaltado = (indiceResaltado + delta + resultadosPanel.length) % resultadosPanel.length;
		const r = resultadosPanel[indiceResaltado];
		if (r) cajaResaltada = r.ocupante;
	}

	const irAMiCubo = () => {
		if (miPlot) viajarA(miPlot.username);
	}

	const quitarBusqueda = () => {
		cajaSel = null;
		perfil = null;
		resultado = null;
		const url = `/mapa${construirQueryCompleta({ x: viaje?.x ?? null, y: viaje?.y ?? null, z: zoom, caja: cajaSel })}`;
		replaceState(url, {});
	}

	const irAPerfil = (u: string) => {
		const p = parcelas.find((x) => x.username === u);
		goto(p?.tipo === 'grupo' ? `/grupo/${p.slug ?? u}` : `/user/${u}`);
	}

	let ultimaQ = $state('');
	$effect(() => {
		const clave = `${q}|${attr}`;
		if (urlLista && clave !== ultimaQ) {
			ultimaQ = clave;
			void buscarPorUrl();
		}
	});
	$effect(() => {
		void cajaSel;
		void viaje;
		void zoom;
		sincronizarUrl();
	});

	onMount(() => {
		const mq = window.matchMedia('(max-width: 639px)');
		esCelular = mq.matches;
		const alCambio = (e: MediaQueryListEvent) => (esCelular = e.matches);
		mq.addEventListener('change', alCambio);
		const alTecla = (e: KeyboardEvent) => {
			const tag = (e.target as HTMLElement | null)?.tagName;
			const enCampo = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
			if (e.key === '/' && !enCampo) {
				e.preventDefault();
				document.getElementById('buscador-global')?.focus();
				return;
			}
			if (enCampo) return;
			if (e.key === 'Escape') {
				if (cajaSel) cerrarCaja();
			} else if (e.key === 'Enter' && indiceResaltado >= 0 && resultadosPanel[indiceResaltado]) {
				viajarA(resultadosPanel[indiceResaltado].ocupante);
			} else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
				e.preventDefault();
				moverResaltado(1);
			} else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
				e.preventDefault();
				moverResaltado(-1);
			} else if (e.key === '+' || e.key === '=') zoom = Math.min(2.5, zoom + 0.2);
			else if (e.key === '-' || e.key === '_') zoom = Math.max(0.5, zoom - 0.2);
			else if (e.key === '0') window.dispatchEvent(new CustomEvent('mapa:encuadrar'));
		};
		window.addEventListener('keydown', alTecla);
		void ciudad
			.load()
			.then(() => {
				const v = parsearVistaCompleta(page.url.searchParams);
				if (v.caja) {
					const p = parcelas.find((x) => x.username.toLowerCase() === (v.caja as string).toLowerCase());
					if (p) {
						viaje = { ...p.plot };
						void elegirCaja(p.username);
					}
				} else if (v.x !== null && v.y !== null) viaje = { x: v.x, y: v.y };
				if (v.z !== null) zoom = Math.min(2.5, Math.max(0.5, v.z));
			})
			.finally(() => {
				urlLista = true;
				ultimaQ = `${q}|${attr}`;
				void buscarPorUrl();
				sincronizarUrl();
			});
		return () => {
			mq.removeEventListener('change', alCambio);
			window.removeEventListener('keydown', alTecla);
		};
	});
</script>

<svelte:head><title>Mapa — Posta</title></svelte:head>

<div class="relative flex h-dvh flex-col overflow-hidden" aria-label="Mapa de la ciudad">
	{#if ciudad.getError()}
		<div class="z-nav flex items-center justify-center gap-2 bg-danger-soft px-3 py-1.5 text-body" role="alert">
			<span>{ERRORES.zonaMapa}.</span>
			<button type="button" class="cursor-pointer font-bold underline" onclick={() => ciudad.reload()}>Reintentar</button>
		</div>
	{/if}
	{#if ciudad.getLoading()}
		<div class="flex min-h-0 flex-1" role="status" aria-busy="true" aria-label="Cargando ciudad"></div>
	{:else}
			<div class="flex min-h-0 flex-1">
				{#if hayBusqueda && !esCelular}
					<div class="w-80 shrink-0 overflow-y-auto" aria-label="Zona de resultados">
						<PanelResultados
							total={resultado?.n_postas ?? 0}
							resultados={resultadosPanel}
							cajaResaltada={cajaResaltada}
							sinResultados={resultado !== null && resultadosPanel.length === 0}
							onhover={(u) => (cajaResaltada = u)}
							onelegir={viajarA}
							oncerrar={quitarBusqueda}
						/>
					</div>
				{/if}
				<div class="relative min-w-0 flex-1" aria-label="Lienzo de la ciudad" style={hayBusqueda && !esCelular ? 'width: calc(100% - 320px);' : undefined}>
					<CiudadFondo
						parcelas={parcelas}
						explorable
						seleccion={cajaSel}
						coincidentes={coincidentes}
						seguidos={null}
						viaje={viaje}
						onterreno={viajarA}
						onvacio={cerrarCaja}
						onvisitar={() => cajaSel && irAPerfil(cajaSel)}
						onvista={(r) => (rectVista = r)}
					/>
					{#if cajaSel && perfil && !esCelular}
						<div class="pointer-events-none absolute top-3 z-mapa-overlay {ladoTarjetaSel === 'izquierda' ? 'left-3' : 'right-3'}">
							<TarjetaCuenta
								username={cajaSel}
								nombre={perfil.nombre ?? elegida?.nombre ?? null}
								foto_url={perfil.foto_url}
								bio={perfil.bio}
								insignia={perfil.insignia}
								privada={perfil.privada}
								atributos={[]}
								n_postas={elegida?.n_postas ?? 0}
								lado={ladoTarjetaSel}
								oncerrar={cerrarCaja}
								onperfil={() => cajaSel && irAPerfil(cajaSel)}
							/>
						</div>
					{/if}
					<div class="absolute right-3 bottom-3 z-mapa-overlay" aria-label="Zona de controles">
						<ControlesMapa
							mostrarMiCubo={verMiCubo}
							onzoom={(d) => { zoom = Math.min(2.5, Math.max(0.5, zoom + d * 0.2)); window.dispatchEvent(new CustomEvent('mapa:zoom', { detail: d })); }}
							oncentrar={irAMiCubo}
						/>
					</div>
				</div>
			</div>
	{/if}

	{#if esCelular && hayBusqueda}
		<button type="button" aria-label="Ver resultados" class="z-nav mx-auto -mt-12 mb-2 w-fit cursor-pointer rounded-full bg-paper-raised px-4 py-2 shadow-md" onclick={() => (hojaAbierta = !hojaAbierta)}>
			{resultado?.n_postas ?? 0} resultados
		</button>
		{#if hojaAbierta}
			<div class="z-nav max-h-[60dvh] overflow-y-auto border-t border-ink-300 bg-paper-raised" role="dialog" aria-label="Resultados">
				<PanelResultados
					total={resultado?.n_postas ?? 0}
					resultados={resultadosPanel}
					cajaResaltada={cajaResaltada}
					sinResultados={resultado !== null && resultadosPanel.length === 0}
					onhover={(u) => (cajaResaltada = u)}
					onelegir={viajarA}
					oncerrar={quitarBusqueda}
				/>
			</div>
		{/if}
	{/if}
	{#if esCelular && cajaSel && perfil}
		<div class="z-nav max-h-[45dvh] overflow-y-auto border-t border-ink-300 bg-paper-raised" role="dialog" aria-label="Cuenta">
			<TarjetaCuenta
				username={cajaSel}
				nombre={perfil.nombre ?? elegida?.nombre ?? null}
				foto_url={perfil.foto_url}
				bio={perfil.bio}
				insignia={perfil.insignia}
				privada={perfil.privada}
				atributos={[]}
				n_postas={elegida?.n_postas ?? 0}
				lado="derecha"
				oncerrar={cerrarCaja}
				onperfil={() => cajaSel && irAPerfil(cajaSel)}
			/>
		</div>
	{/if}
</div>
