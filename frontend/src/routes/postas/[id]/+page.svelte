<script lang="ts">
	/**
	 * @component PostaDetailPage
	 * @description Detalle de una posta: título, cuerpo completo, metadatos y
	 *              mapa embebido (reutiliza leaflet.ts con carga diferida).
	 *              Lee GET /postas/:id; 404 muestra no-existe (sin fallback).
	 *              SPA estática con fallback a index.html: esta ruta dinámica
	 *              se resuelve en el cliente, no se prerenderiza.
	 */
	import { onMount, onDestroy, tick } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { createResource } from '$lib/core/async.svelte';
	import { postasApi, adhesionesApi } from '$lib/features/postas/api';
	import { ETIQUETAS_VERBO, verboResolver, verbosDe } from '$lib/domain/posta';
	import { session } from '$lib/stores/session.svelte';
	import Papelito from '$lib/features/postas/Papelito.svelte';
	import { ERRORES } from '$lib/voz/mensajes';
	import ReportarModal from '$lib/features/postas/ReportarModal.svelte';
	import { categorias } from '$lib/stores/categorias.svelte';
	import { cargarLeaflet, iconoMarcador } from '$lib/features/mapa/leaflet';
	import { fechaPortada } from '$lib/utils/format';
	import Masthead from '$lib/features/postas/Masthead.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import EstadoVista from '$lib/design-system/primitives/EstadoVista.svelte';
	import PostaDetalles from '$lib/features/postas/PostaDetalles.svelte';
	import PostaCharla from '$lib/features/postas/PostaCharla.svelte';
	import { MapPin } from '@lucide/svelte';
	import { urlDeCompartir, copiarAlPortapapeles } from '$lib/features/postas/compartir';
	import { toast } from '$lib/stores/toast.svelte';

	/** Id de la URL; la posta sale de GET /postas/:id (404 = no existe). */
	let id = $derived(page.params.id ?? '');
	const detalle = createResource(() => postasApi.detalle(id));

	let posta = $derived(detalle.data);

	let conteos = $state<Record<string, number>>({});
	let mias = $state<string[]>([]);
	let reportarRef = $state<{ abrir: () => void } | null>(null);
	let modalReporte = $state(false);
	let borrandose = $state(false);
	let esMia = $derived(posta ? session.esAutor(posta.author_id) : false);
	let etiquetaVerbo = $derived(
		(t: string) => (ETIQUETAS_VERBO as Record<string, string>)[t] ?? t
	);

	// Propósito: espejar conteos/adhesiones de la posta cargada (mismo cableado que FeedCard).
	$effect(() => {
		if (posta) {
			conteos = { ...posta.adhesiones };
			mias = [...(posta.mis_adhesiones ?? [])];
		}
	});

	let mapaEl: HTMLDivElement | null = $state(null);
	let mapa: { remove: () => void } | null = null;

	const fecha = fechaPortada();

	onMount(() => {
		categorias.load();
		void detalle.reload().then(() => void montarMapa());
	});

	// Propósito: si el id cambia sin remontar (navegación cliente), recarga
	// datos y remonta el mapa con cleanup del anterior.
	$effect(() => {
		const actual = id;
		if (!actual) return;
		mapa?.remove();
		mapa = null;
		void detalle.reload().then(() => void montarMapa());
	});

	onDestroy(() => mapa?.remove());

	// Propósito: toggle de adhesión con sesión (cableado de FeedCard); sin sesión va a /login.
	async function toggleAdhesion(tipo: string) {
		if (!posta) return;
		if (!session.autenticado) {
			await goto('/login');
			return;
		}
		try {
			if (mias.includes(tipo)) {
				await adhesionesApi.sacar(posta.id, tipo);
				mias = mias.filter((x) => x !== tipo);
				conteos = { ...conteos, [tipo]: Math.max(0, (conteos[tipo] ?? 0) - 1) };
			} else {
				await adhesionesApi.adherir(posta.id, tipo);
				mias = [...mias, tipo];
				conteos = { ...conteos, [tipo]: (conteos[tipo] ?? 0) + 1 };
			}
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : 'No se pudo registrar');
		}
	}

	// Propósito: `mas` abre el verbo extra cuando hay más de 2 (igual que FeedCard).
	function masVerbos() {
		if (!posta) return;
		const extras = verbosDe(posta.categoria).slice(2);
		if (extras.length > 0) void toggleAdhesion(extras[0]);
		else void goto(`/postas/${posta.id}`);
	}

	// Propósito: guardar idempotente con sesión (cableado de FeedCard).
	async function guardar() {
		if (!posta) return;
		if (!session.autenticado) {
			await goto('/login');
			return;
		}
		try {
			if (posta.guardada) await postasApi.desguardar(posta.id);
			else await postasApi.guardar(posta.id);
			posta.guardada = !posta.guardada;
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : 'No se pudo guardar');
		}
	}

	// Propósito: resolver idempotente del autor; ante éxito recarga el detalle.
	async function resolver() {
		if (!posta) return;
		try {
			await postasApi.resolver(posta.id);
			toast.show('success', `${verboResolver(posta.categoria)} — listo`);
			await detalle.reload();
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : 'No se pudo resolver');
		}
	}

	// Propósito: borrar pide confirmación y vuelve al feed (solo autor).
	async function borrar() {
		if (!posta) return;
		if (!confirm(`¿Borrar «${posta.titulo}»?`)) return;
		borrandose = true;
		try {
			await postasApi.borrar(posta.id);
			toast.show('success', 'Posta borrada');
			await goto('/feed');
		} catch (e) {
			borrandose = false;
			toast.show('error', e instanceof Error ? e.message : 'No se pudo borrar');
		}
	}

	// Propósito: copiar el enlace compartible (tarjeta OG) y avisar con toast;
	// si el dispositivo ofrece menú nativo, se usa en el otro botón.
	async function copiarEnlace() {
		if (!posta) return;
		const ok = await copiarAlPortapapeles(urlDeCompartir(posta.id));
		toast.show(ok ? 'success' : 'error', ok ? 'Enlace copiado' : 'No se pudo copiar el enlace');
	}

	// Propósito: abrir el menú nativo (celular); si no existe, cae al copiado.
	async function compartirNativo() {
		if (!posta) return;
		const url = urlDeCompartir(posta.id);
		if (typeof navigator.share === 'function') {
			try {
				await navigator.share({ title: posta.titulo, url });
			} catch {
				// El usuario cerró el menú: no es un error, no se avisa nada.
			}
			return;
		}
		await copiarEnlace();
	}

	// Propósito: monta un mapa simple centrado en la posta (solo si tiene coords).
	async function montarMapa() {
		await tick();
		const p = detalle.data;
		if (!p || p.lat === null || p.lng === null || !mapaEl) return;
		const L = await cargarLeaflet();
		const m = L.map(mapaEl, { center: [p.lat, p.lng], zoom: 15, scrollWheelZoom: false });
		L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
			maxZoom: 19,
			attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
		}).addTo(m);
		L.marker([p.lat, p.lng], { icon: iconoMarcador(L, 'idle') }).addTo(m);
		mapa = m;
	}
</script>

<svelte:head
	><title>{posta ? `${posta.titulo} — Posta` : 'Esa posta no existe — Posta'}</title></svelte:head
>

<Masthead {fecha} />

<main class="mx-auto max-w-3xl px-4 py-8">
	<Button variant="ghost" size="sm" onclick={() => goto('/feed')}>← Volver al feed</Button
	>

	<EstadoVista
		cargando={detalle.loading}
		error={detalle.error && detalle.error.status !== 404 ? (detalle.error.message ?? ERRORES.carga) : null}
		vacio={!posta}
		tituloVacio="Este papelito ya no está clavado"
		textoVacio="Capaz se borró o el enlace está mal."
		etiquetaAccionVacio="Volver al feed"
		onaccionVacio={() => goto('/feed')}
		onreintentar={() => detalle.reload()}
	>
		{#if posta}
		<div class="mt-6">
			<Papelito
				{posta}
				tamano="completo"
				guardada={posta.guardada}
				{borrandose}
				{esMia}
				misAdhesiones={mias}
				{conteos}
				verbosEtiqueta={etiquetaVerbo}
				onadherir={(t) => void toggleAdhesion(t)}
				onmas={masVerbos}
				onguardar={() => void guardar()}
				oncompartir={() => void compartirNativo()}
				onreportar={() => reportarRef?.abrir()}
				oneditar={() => void goto(`/postas/${posta.id}?editar=1`)}
				onborrar={() => void borrar()}
				onautor={() => void goto(`/user/${posta.author_username}`)}
			/>
		</div>
		{#if esMia && !posta.resolved}
			<button
				type="button"
				class="mt-2 inline-flex min-h-[44px] items-center px-3 text-body font-semibold text-ink-700"
				onclick={() => void resolver()}
				aria-label={`${verboResolver(posta.categoria)} la posta «${posta.titulo}»`}
			>
				{verboResolver(posta.categoria)}
			</button>
		{/if}
		<ReportarModal
			bind:this={reportarRef}
			bind:open={modalReporte}
			objetoTipo="posta"
			objetoId={posta.id}
			titulo="Reportar posta"
		/>

		<PostaDetalles items={posta.items ?? []} />

		<section aria-label="Compartir esta posta" class="mt-4 flex flex-wrap gap-2">
			<Button variant="secondary" size="sm" onclick={() => void copiarEnlace()}
				>Copiar enlace</Button
			>
			<Button variant="secondary" size="sm" onclick={() => void compartirNativo()}>Compartir</Button>
		</section>

		<PostaCharla {posta} onchange={() => detalle.reload()} />

		{#if posta.lat !== null && posta.lng !== null}
			<section class="mt-4" aria-label="Ubicación de la posta">
				<div bind:this={mapaEl} class="h-64 w-full border border-ink-200"></div>
				<a
					class="mt-2 inline-flex items-center gap-1 text-caption text-ink-600 hover:text-ink-900"
					href="https://www.google.com/maps/search/?api=1&query={posta.lat},{posta.lng}"
					target="_blank"
					rel="noopener noreferrer"
				>
					<MapPin size={16} strokeWidth={1.75} />
					<span>abrir en mapa externo</span>
				</a>
			</section>
		{/if}
		{/if}
	</EstadoVista>
</main>
