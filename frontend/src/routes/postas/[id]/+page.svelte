<script lang="ts">
	/**
	 * @component PostaDetailPage
	 * @description Detalle por zonas (UI-08): AI Volver+migas / AD acciones;
	 *              CI papelito 560 / CC conversación 520 / CD lateral 320;
	 *              BI vacía / BC más del autor / BD parecidas. Celular en una
	 *              columna con barra de acciones pegajosa y campo sobre la nav.
	 */
	import { onMount, onDestroy, tick } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { createResource } from '$lib/core/async.svelte';
	import { postasApi, adhesionesApi } from '$lib/features/postas/api';
	import { ETIQUETAS_VERBO, verboResolver, verbosDe } from '$lib/domain/posta';
	import { masDelAutor, migasDe, parecidas, redireccionLogin, filasAdhesion, armarAdhesionPayload } from '$lib/features/postas/detalle';
	import { encuentroFijadoDe } from '$lib/features/postas/conversacion';
	import { esVerboDeCategoria } from '$lib/domain/posta';
	import { session } from '$lib/stores/session.svelte';
	import Papelito from '$lib/features/postas/Papelito.svelte';
	import { ERRORES, caida } from '$lib/voz/mensajes';
	import ReportarModal from '$lib/features/postas/ReportarModal.svelte';
	import { categorias } from '$lib/stores/categorias.svelte';
	import { cargarLeaflet, iconoMarcador } from '$lib/features/mapa/leaflet';
	import { fechaPortada, formatoFechaSeguro } from '$lib/utils/format';
	import Masthead from '$lib/features/postas/Masthead.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import EstadoVista from '$lib/design-system/primitives/EstadoVista.svelte';
	import Icono from '$lib/design-system/primitives/Icono.svelte';
	import PostaDetalles from '$lib/features/postas/PostaDetalles.svelte';
	import PostaCharla from '$lib/features/postas/PostaCharla.svelte';
	import BotonSeguir from '$lib/features/world/BotonSeguir.svelte';
	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';
	import CompartirModal from '$lib/features/ventanas/CompartirModal.svelte';
	import { urlDeCompartir } from '$lib/features/postas/compartir';
	import { toast } from '$lib/stores/toast.svelte';
	import { worldApi } from '$lib/features/world/api';

	/** Id de la URL; la posta sale de GET /postas/:id (404 único: no existe, vencida o privada). */
	let id = $derived(page.params.id ?? '');
	const detalle = createResource(() => postasApi.detalle(id));
	const feed = createResource(() => postasApi.listar());

	let posta = $derived(detalle.getData());
	let migas = $derived(posta ? migasDe(posta) : []);
	let feedData = $derived(feed.getData());
	let detalleError = $derived(detalle.getError());
	let masAutor = $derived(posta && feedData ? masDelAutor(feedData, posta) : []);
	let similares = $derived(posta && feedData ? parecidas(feedData, posta) : []);

	let conteos = $state<Record<string, number>>({});
	let mias = $state<string[]>([]);
	let reportarRef = $state<{ abrir: () => void } | null>(null);
	let modalReporte = $state(false);
	let borrandose = $state(false);
	let menuMas = $state(false);
	let visorFoto = $state(false);
	let visorDisparador: HTMLElement | null = null;
	let hojaCompartir = $state(false);
	let esMia = $derived(posta ? session.esAutor(posta.author_id) : false);
	let etiquetaVerbo = $derived(
		(t: string) => (ETIQUETAS_VERBO as Record<string, string>)[t] ?? t
	);
	// Propósito: encuentro fijado del CD (UI-44): sale de los items de la posta.
	let encuentro = $derived(posta ? encuentroFijadoDe(posta.items ?? [], []) : null);

	// Propósito: espejar conteos/adhesiones de la posta cargada (mismo cableado que FeedCard).
	$effect(() => {
		if (posta) {
			conteos = { ...posta.adhesiones };
			mias = [...(posta.mis_adhesiones ?? [])];
		}
	});

	// Propósito: el visor atrapa el foco y Esc lo devuelve al disparador (UI-08).
	$effect(() => {
		if (!visorFoto) return;
		const nodo = document.getElementById('visor-foto');
		(visorDisparador as HTMLElement | null)?.blur?.();
		nodo?.focus();
		const alTecla = (e: KeyboardEvent) => {
			if (e.key === 'Escape') cerrarVisor();
		};
		document.addEventListener('keydown', alTecla);
		return () => document.removeEventListener('keydown', alTecla);
	});

	let mapaEl: HTMLDivElement | null = $state(null);
	let mapa: { remove: () => void } | null = null;

	const fecha = fechaPortada();

	onMount(() => {
		categorias.load();
		void detalle.reload().then(() => void montarMapa());
		void feed.reload();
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

	// Propósito: exige sesión para actuar; sin sesión va a /login con redirect.
	const exigirSesion = async (): Promise<boolean> => {
		if (session.getAutenticado() || !posta) return true;
		await goto(redireccionLogin(posta.id));
		return false;
	}

	// Propósito: toggle de adhesión con sesión; sin sesión va a /login.
	// Solo ofrece verbos de la categoría (UI-43); monto solo con `ofrecer`;
	// verbo inválido (400) se avisa bajo el campo, bloqueo (404) recarga al
	// estado no disponible.
	const toggleAdhesion = async (tipo: string) => {
		if (!posta || !(await exigirSesion())) return;
		const payload = armarAdhesionPayload(tipo, posta.categoria, undefined, esVerboDeCategoria);
		if ('error' in payload) {
			toast.show('error', payload.error);
			return;
		}
		if (!esVerboDeCategoria(posta.categoria, tipo)) {
			toast.show('error', `«${tipo}» no vale para esta posta`);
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
			const estado = (e as { status?: number })?.status;
			if (estado === 404) {
				await detalle.reload();
				return;
			}
			toast.show('error', e instanceof Error ? e.message : caida('registrar'));
		}
	}

	// Propósito: `mas` abre el verbo extra cuando hay más de 2 (igual que FeedCard).
	const masVerbos = () => {
		if (!posta) return;
		const extras = verbosDe(posta.categoria).slice(2);
		if (extras.length > 0) void toggleAdhesion(extras[0]);
		else void goto(`/postas/${posta.id}`);
	}

	// Propósito: guardar idempotente con sesión.
	const guardar = async () => {
		if (!posta || !(await exigirSesion())) return;
		try {
			if (posta.guardada) await postasApi.desguardar(posta.id);
			else await postasApi.guardar(posta.id);
			posta.guardada = !posta.guardada;
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : caida('guardar'));
		}
	}

	// Propósito: resolver idempotente del autor; ante éxito recarga el detalle.
	const resolver = async () => {
		if (!posta) return;
		try {
			await postasApi.resolver(posta.id);
			toast.show('success', `${verboResolver(posta.categoria)} — listo`);
			await detalle.reload();
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : caida('resolver'));
		}
	}

	// Propósito: borrar con confirmación modal y vuelta al feed (solo autor).
	const borrar = async () => {
		if (!posta) return;
		const ok = await confirmDialog
			.request({
				title: 'Borrar posta',
				message: `¿Borrar «${posta.titulo}»? Esta acción no se puede deshacer.`,
				okLabel: 'Borrar',
				danger: true
			})
			.catch(() => false);
		if (!ok) return;
		borrandose = true;
		try {
			await postasApi.borrar(posta.id);
			toast.show('success', 'Posta borrada');
			await goto('/feed');
		} catch (e) {
			borrandose = false;
			toast.show('error', e instanceof Error ? e.message : caida('borrar'));
		}
	}

	// Propósito: silenciar al autor desde el detalle (no autores); sin sesión va a /login.
	const silenciarAutor = async () => {
		if (!posta || !(await exigirSesion())) return;
		try {
			await worldApi.silenciarA(posta.author_username);
			toast.show('success', `Silenciaste a @${posta.author_username}`);
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : caida('silenciar.'));
		}
	}

	// Propósito: abrir el menú nativo (celular); si no existe, abre la ventana UI-38.
	const compartirNativo = async () => {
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
		hojaCompartir = true;
	}

	// Propósito: abre el visor recordando el disparador para devolverle el foco.
	const abrirVisor = (origen: HTMLElement | null) => {
		visorDisparador = origen;
		visorFoto = true;
	}

	// Propósito: cierra el visor y devuelve el foco al disparador.
	const cerrarVisor = () => {
		visorFoto = false;
		visorDisparador?.focus?.();
		visorDisparador = null;
	}

	// Propósito: monta el minimapa de 320×200 centrado en la posta (solo con coords).
	const montarMapa = async () => {
		await tick();
		const p = detalle.getData();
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

<main class="mx-auto max-w-7xl px-4 py-6">
	<EstadoVista
		cargando={detalle.getLoading()}
		error={detalleError && detalleError.status !== 404 ? (detalleError.message ?? ERRORES.carga) : null}
		vacio={!posta}
		tituloVacio="Este papelito ya no está clavado"
		textoVacio="Capaz se borró, venció o el enlace está mal."
		etiquetaAccionVacio="Volver al feed"
		onaccionVacio={() => goto('/feed')}
		onreintentar={() => detalle.reload()}
	>
	{#if posta}
		<!-- AI / AD -->
		<div class="flex flex-wrap items-center justify-between gap-2">
			<nav class="flex min-h-[44px] flex-wrap items-center gap-2 text-body" aria-label="Migas de pan">
				<Button variant="ghost" size="sm" onclick={() => history.back()}><Icono nombre="ArrowLeft" /> Volver</Button>
				{#each migas as miga, i}
					{#if i < migas.length - 1}
						<a class="text-ink-600 hover:text-ink-900" href="/feed">{miga}</a>
						<Icono nombre="ChevronRight" clase="text-ink-400" />
					{:else}
						<span class="font-semibold text-ink-900" aria-current="page">{miga}</span>
					{/if}
				{/each}
			</nav>
			<div class="flex items-center gap-2" aria-label="Acciones de la posta">
				<Button variant="secondary" size="sm" onclick={() => void guardar()}>
					{#if posta.guardada}<Icono nombre="Bookmark" />{/if}
					{posta.guardada ? 'Guardada' : 'Guardar'}
				</Button>
				<Button variant="secondary" size="sm" onclick={() => void compartirNativo()}>Compartir</Button>
				<div class="relative">
					<Button
						variant="ghost"
						size="sm"
						aria-label="Más acciones"
						aria-expanded={menuMas}
						onclick={() => (menuMas = !menuMas)}
					>
						<Icono nombre="Ellipsis" />
					</Button>
					{#if menuMas}
						<ul
							class="absolute right-0 z-menu mt-1 w-44 border border-ink-200 bg-paper py-1 shadow-lg"
							role="menu"
						>
							{#if esMia}
								<li><button role="menuitem" class="block w-full px-3 py-2 text-left text-body hover:bg-paper-raised" onclick={() => { menuMas = false; void goto(`/postas/${posta.id}/editar`); }}>Editar</button></li>
								<li><button role="menuitem" class="block w-full px-3 py-2 text-left text-body text-danger hover:bg-paper-raised" onclick={() => { menuMas = false; void borrar(); }}>Borrar</button></li>
							{/if}
							{#if !esMia}
								<li><button role="menuitem" class="block w-full px-3 py-2 text-left text-body hover:bg-paper-raised" onclick={() => { menuMas = false; void silenciarAutor(); }}>Silenciar</button></li>
							{/if}
							<li><button role="menuitem" class="block w-full px-3 py-2 text-left text-body hover:bg-paper-raised" onclick={() => { menuMas = false; reportarRef?.abrir(); }}>Reportar</button></li>
						</ul>
					{/if}
				</div>
			</div>
		</div>

		<!-- Barra pegajosa de celular: verbos + Guardar + Compartir -->
		<div
			class="sticky top-0 z-mapa-overlay mt-3 flex items-center gap-2 overflow-x-auto border-y border-ink-200 bg-paper py-2 lg:hidden"
			aria-label="Acciones rápidas"
		>
			{#each verbosDe(posta.categoria).slice(0, 2) as v}
				<button
					type="button"
					class="min-h-[44px] shrink-0 border px-3 py-1 text-body {mias.includes(v) ? 'border-brand bg-brand-soft font-semibold' : 'border-ink-200'}"
					aria-pressed={mias.includes(v)}
					onclick={() => void toggleAdhesion(v)}
				>
					{etiquetaVerbo(v)}{conteos[v] ? ` · ${conteos[v]}` : ''}
				</button>
			{/each}
			<button type="button" class="min-h-[44px] shrink-0 border border-ink-200 px-3 py-1 text-body" onclick={() => void guardar()}>
				{posta.guardada ? 'Guardada' : 'Guardar'} {#if posta.guardada}<Icono nombre="Bookmark" />{/if}
			</button>
			<button type="button" class="min-h-[44px] shrink-0 border border-ink-200 px-3 py-1 text-body" onclick={() => void compartirNativo()}>
				Compartir
			</button>
		</div>

		<!-- CI / CC / CD -->
		<div class="mt-4 grid gap-6 lg:grid-cols-[minmax(0,560px)_minmax(0,520px)_minmax(0,320px)] lg:justify-center lg:items-start">
			<article class="mx-auto w-full max-w-[560px]" aria-label="Papelito completo">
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
					oneditar={() => void goto(`/postas/${posta.id}/editar`)}
					onborrar={() => void borrar()}
					onautor={() => void goto(`/user/${posta.author_username}`)}
				/>
				{#if posta.foto}
					<button
						type="button"
						class="mt-2 block w-full"
						aria-label="Ampliar foto de la posta"
						onclick={(e) => abrirVisor(e.currentTarget)}
					>
						<img src={posta.foto} alt="Foto de {posta.titulo}" class="aspect-[4/3] w-full object-cover" loading="lazy" />
					</button>
				{/if}
				<h1 class="sr-only">{posta.titulo}</h1>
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
				<PostaDetalles items={posta.items ?? []} />
			</article>

			<div class="mx-auto flex w-full max-w-[520px] flex-col" aria-label="Conversación y compartir">
				<PostaCharla {posta} onchange={() => detalle.reload()} />
				<section aria-label="Compartir esta posta" class="mt-3 flex flex-wrap gap-2">
					<Button variant="secondary" size="sm" onclick={() => (hojaCompartir = true)}>Copiar enlace</Button>
					<Button variant="secondary" size="sm" onclick={() => void compartirNativo()}>Compartir</Button>
				</section>
			</div>

			<aside class="mx-auto flex w-full max-w-[320px] flex-col gap-4" aria-label="Datos de la posta">
				<section class="border border-ink-200 bg-paper-raised p-3" aria-label="Autor">
					<h2 class="font-display text-base font-semibold text-ink-900">Autor</h2>
					<div class="mt-2 flex items-center gap-3">
						<span class="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-ink-200 text-xl font-semibold text-ink-700" aria-hidden="true">
							{posta.author_username.slice(0, 1).toUpperCase()}
						</span>
						<div class="min-w-0">
							<p class="truncate text-body font-semibold text-ink-900">@{posta.author_username}</p>
							{#if posta.author_vive_en}<p class="text-caption text-ink-600">{posta.author_vive_en}</p>{/if}
						</div>
					</div>
					{#if !esMia}
						<div class="mt-2 flex gap-2">
							<BotonSeguir username={posta.author_username} />
							<Button variant="secondary" size="sm" onclick={() => void goto(`/login?redirect=${encodeURIComponent(`/postas/${posta.id}`)}`)}>
								Mensaje
							</Button>
						</div>
					{/if}
				</section>

				{#if posta.lat !== null && posta.lng !== null}
					<section class="border border-ink-200 bg-paper-raised p-3" aria-label="Ubicación de la posta">
						<h2 class="font-display text-base font-semibold text-ink-900">Ubicación</h2>
						<div bind:this={mapaEl} class="mt-2 h-[200px] w-full border border-ink-200" role="img" aria-label="Minimapa de la ubicación"></div>
						<a
							class="mt-2 inline-flex min-h-[44px] items-center gap-1 text-body text-brand hover:underline"
							href="/mapa?caja={encodeURIComponent(posta.author_username)}"
						>
							<Icono nombre="MapPin" />
							<span>Ver en la ciudad</span>
						</a>
					</section>
				{/if}

				{#if encuentro}
					<section class="border border-ink-200 bg-paper-raised p-3" aria-label="Encuentro fijado">
						<h2 class="font-display text-base font-semibold text-ink-900">Encuentro fijado</h2>
						<p class="mt-1 text-body text-ink-700">{encuentro}</p>
					</section>
				{/if}

				<section class="border border-ink-200 bg-paper-raised p-3" aria-label="Adhesiones">
					<h2 class="font-display text-base font-semibold text-ink-900">Adhesiones</h2>
					<ul class="mt-2 flex flex-col gap-1">
						{#each filasAdhesion(posta.categoria, conteos, verbosDe) as f}
							<li class="flex items-center justify-between text-body text-ink-700">
								<button
									type="button"
									class="min-h-[44px] text-left hover:underline {mias.includes(f.tipo) ? 'font-semibold' : ''}"
									aria-pressed={mias.includes(f.tipo)}
									aria-label="Adherir con {etiquetaVerbo(f.tipo)}"
									onclick={() => void toggleAdhesion(f.tipo)}
								>{etiquetaVerbo(f.tipo)}</button><span class="font-semibold">{f.conteo}</span>
							</li>
						{/each}
					</ul>
					{#if filasAdhesion(posta.categoria, conteos, verbosDe).every((f) => f.conteo === 0)}
						<p class="text-body text-ink-600">Todavía sin adhesiones.</p>
					{/if}
				</section>

				<section class="border border-ink-200 bg-paper-raised p-3" aria-label="Datos de publicación">
					<h2 class="font-display text-base font-semibold text-ink-900">Datos</h2>
					<p class="mt-1 text-body text-ink-700">
						Publicada {formatoFechaSeguro(posta.created_at)}{typeof posta.vistas === 'number' ? ` · ${posta.vistas} vistas` : ''}{posta.expires_at ? ` · Vence ${formatoFechaSeguro(posta.expires_at)}` : ''}
					</p>
					{#if posta.resolved}<p class="mt-1 text-body font-semibold text-ink-900" role="status">Resuelta</p>{/if}
				</section>
			</aside>
		</div>

		<!-- BI / BC / BD -->
		<div class="mt-8 grid gap-6 lg:grid-cols-[minmax(0,560px)_minmax(0,520px)_minmax(0,320px)] lg:justify-center">
			<div class="hidden lg:block" aria-hidden="true"></div>
			<section aria-label="Más de @{posta.author_username}">
				<h2 class="font-display text-lg font-semibold text-ink-900">Más de @{posta.author_username}</h2>
				{#if masAutor.length === 0}
					<p class="mt-2 text-body text-ink-600">Por ahora no hay más papelitos de este autor.</p>
				{:else}
					<ul class="mt-2 flex flex-col gap-2">
						{#each masAutor as r}
							<li><a class="block" href="/postas/{r.id}" aria-label="Ver {r.titulo}"><Papelito posta={r} tamano="mini" /></a></li>
						{/each}
					</ul>
				{/if}
			</section>
			<section aria-label="Parecidas">
				<h2 class="font-display text-lg font-semibold text-ink-900">Parecidas</h2>
				{#if similares.length === 0}
					<p class="mt-2 text-body text-ink-600">No hay parecidas en esta categoría por ahora.</p>
				{:else}
					<ul class="mt-2 flex flex-col gap-2">
						{#each similares as r}
							<li><a class="block" href="/postas/{r.id}" aria-label="Ver {r.titulo}"><Papelito posta={r} tamano="mini" /></a></li>
						{/each}
					</ul>
				{/if}
			</section>
		</div>

		<ReportarModal
			bind:this={reportarRef}
			bind:open={modalReporte}
			objetoTipo="posta"
			objetoId={posta.id}
			titulo="Reportar posta"
		/>

		{#if visorFoto && posta.foto}
			<div
				id="visor-foto"
				class="fixed inset-0 z-hoja flex items-center justify-center bg-black/90 p-4"
				role="dialog"
				aria-modal="true"
				aria-label="Foto de {posta.titulo}"
				tabindex="-1"
			>
				<img src={posta.foto} alt="Foto de {posta.titulo}" class="max-h-full max-w-full object-contain" />
				<Button variant="secondary" size="sm" onclick={cerrarVisor}>Cerrar (Esc)</Button>
			</div>
		{/if}

		{#if posta}
			<CompartirModal
				bind:open={hojaCompartir}
				titulo={posta.titulo}
				cuerpo={posta.cuerpo}
				enlace={urlDeCompartir(posta.id)}
			/>
		{/if}
	{/if}
	</EstadoVista>
</main>
