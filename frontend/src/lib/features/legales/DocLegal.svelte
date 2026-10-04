<script lang="ts">
	import { caida } from '$lib/voz/messages';
	/**
	 * @component DocLegal
	 * @description Documento legal legible (UI-18): cabecera AI/AC/AD, índice sticky
	 * 240px (acordeón en celular), columna 68ch body-lg con anclas copiables,
	 * pie BI/BC/BD. Público sin sesión; imprime limpio; versión = registro.
	 */
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { legalesApi, type DocLegal } from '$lib/features/legales/api';
	import { authApi } from '$lib/features/auth';
	import { seccionarLegal } from '$lib/features/legales/secciones';
	import { createResource } from '$lib/core/async.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import { session } from '$lib/stores/session.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import Logo from '$lib/design-system/primitives/Logo.svelte';

	type Props = {
		key: 'terminos' | 'privacidad' | 'normas';
		pendiente?: boolean;
		destino?: string;
	};

	let { key, pendiente = false, destino = '/mapa' }: Props = $props();

	const ORDEN = [
		{ clave: 'terminos', titulo: 'Términos de uso', ruta: '/terminos' },
		{ clave: 'privacidad', titulo: 'Política de privacidad', ruta: '/privacidad' },
		{ clave: 'normas', titulo: 'Normas de la comunidad', ruta: '/normas' }
	] as const;
	const idx = ORDEN.findIndex((d) => d.clave === key);
	const anterior = idx > 0 ? ORDEN[idx - 1] : null;

	// Propósito: baja el doc de la fuente única (backend versionado), sin texto propio.
	const doc = createResource<DocLegal>(() => legalesApi.doc(key));
	$effect(() => {
		void doc.load();
	});

	let docData = $derived(doc.getData());
	let partes = $derived(
		docData ? seccionarLegal(docData.cuerpo) : { intro: '', secciones: [] }
	);
	let activa = $state('');
	let aceptando = $state(false);
	// UI-40: la aceptación exige marcar la casilla antes de tocar Aceptar.
	let lei = $state(false);
	let saliendo = $state(false);

	// Propósito: resalta el apartado visible en el índice; si falla, queda sin resaltar.
	$effect(() => {
		if (!partes.secciones.length) return;
		const obs = new IntersectionObserver(
			(es) => {
				for (const e of es) if (e.isIntersecting) activa = e.target.id;
			},
			{ rootMargin: '-20% 0px -70% 0px' }
		);
		for (const s of partes.secciones) {
			const el = document.getElementById(s.id);
			if (el) obs.observe(el);
		}
		return () => obs.disconnect();
	});

	const vigenciaLinda = (v: string): string => {
		const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
		if (!m) return v;
		return `${m[3]}/${m[2]}/${m[1]}`;
	}

	// Propósito: copia el enlace al apartado; si falla, avisa sin romper la lectura.
	const copiarAncla = async (id: string): Promise<void> => {
		const url = `${page.url.origin}${page.url.pathname}#${id}`;
		try {
			await navigator.clipboard.writeText(url);
			toast.show('success', 'Enlace al apartado copiado.');
		} catch {
			toast.show('error', caida('copiar el enlace.'));
		}
		history.replaceState(null, '', `#${id}`);
	}

	const imprimir = (): void => {
		window.print();
	}

	const arriba = (): void => {
		window.scrollTo({ top: 0, behavior: 'smooth' });
	}

	// Propósito: guarda la aceptación vigente y sigue al destino; falla con toast.
	// UI-40: sin casilla marcada no se envía (el botón ya viene deshabilitado).
	const aceptar = async (): Promise<void> => {
		if (!lei || aceptando) return;
		aceptando = true;
		try {
			await legalesApi.aceptar();
			session.marcarTerminos();
			toast.show('success', '¡Gracias! Ya aceptaste los términos vigentes.');
			await goto(destino);
		} catch {
			toast.show('error', caida('guardar tu aceptación. Reintentá.'));
		} finally {
			aceptando = false;
		}
	}

	// Propósito: UI-40, alternativa a no aceptar — cerrar sesión y salir al login.
	const salir = async (): Promise<void> => {
		if (saliendo) return;
		saliendo = true;
		try {
			await authApi.logout();
		} catch {
			// Sin sesión válida igual se sale al login.
		} finally {
			session.logout();
			saliendo = false;
			await goto('/login');
		}
	}
</script>

{#if doc.getLoading()}
	<p role="status" class="mx-auto max-w-2xl px-4 py-8">Cargando…</p>
{:else if doc.getError()}
	<p role="alert" class="mx-auto max-w-2xl px-4 py-8">
		{caida('cargar el documento')}
		<button class="underline" onclick={() => doc.reload()}>Reintentá</button>
	</p>
{:else if docData}
	{@const d = docData}
	<div class="legal">
		<!-- AI · AC · AD -->
		<div data-cabecera-contenido class="legal-cabecera">
			<a
				href={session.getAutenticado() ? '/mapa' : '/'}
				aria-label="Posta, inicio"
				class="legal-logo"
			>
				<Logo variant="full" height={24} />
			</a>
			<div class="legal-titulo">
				<h1 class="legal-h1">{d.titulo}</h1>
				<p class="legal-version">Versión {d.version} · vigente desde {vigenciaLinda(d.vigencia)}</p>
			</div>
			<div class="legal-acciones">
				<button type="button" class="legal-boton" onclick={imprimir}>Imprimir</button>
				{#if session.getAutenticado()}
					<a href="/mapa" class="legal-boton legal-boton--fuerte">Volver a la app</a>
				{:else}
					<a href="/login" class="legal-boton legal-boton--fuerte">Ingresar</a>
				{/if}
			</div>
		</div>

		<!-- Acordeón móvil -->
		<details class="legal-acordeon">
			<summary>Contenido <Icon name="ChevronDown" /></summary>
			<nav aria-label="Índice del documento">
				<ol>
					{#each partes.secciones as s (s.id)}
						<li><a href={`#${s.id}`}>{s.titulo}</a></li>
					{/each}
				</ol>
			</nav>
		</details>

		<div class="legal-cuerpo">
			<!-- CI -->
			<nav aria-label="Índice del documento" class="legal-indice">
				<ol>
					{#each partes.secciones as s (s.id)}
						<li>
							<a href={`#${s.id}`} aria-current={activa === s.id ? 'true' : undefined}>
								{s.titulo}
							</a>
						</li>
					{/each}
				</ol>
			</nav>

			<!-- CC -->
			<article class="legal-texto">
				<p role="note" class="legal-aviso">{d.aviso}</p>
				<p class="legal-intro">{partes.intro}</p>
				{#each partes.secciones as s (s.id)}
					<section id={s.id} aria-labelledby={`${s.id}-t`} class="legal-seccion">
						<h2 id={`${s.id}-t`} class="legal-h2">
							{s.titulo}
							<button
								type="button"
								class="legal-ancla"
								aria-label={`Copiar enlace al apartado ${s.titulo}`}
								onclick={() => copiarAncla(s.id)}
							>
								#
							</button>
						</h2>
						<p>{s.texto}</p>
					</section>
				{/each}
				{#if pendiente}
					<div class="legal-aceptar">
						<label class="legal-casilla">
							<input type="checkbox" bind:checked={lei} />
							Leí los Términos, la Política de privacidad y las Normas
						</label>
						<div class="legal-aceptar-fila">
							<Button
								variant="brand"
								size="md"
								loading={aceptando}
								disabled={!lei || aceptando}
								onclick={aceptar}
								class="min-h-[44px]"
							>
								{aceptando ? 'Guardando…' : 'Aceptar'}
							</Button>
							<Button
								variant="ghost"
								size="md"
								loading={saliendo}
								disabled={saliendo}
								onclick={salir}
								class="min-h-[44px]"
							>
								{saliendo ? 'Saliendo…' : 'Cerrar sesión'}
							</Button>
						</div>
					</div>
				{/if}
			</article>

			<!-- CD vacía -->
			<div aria-hidden="true" class="legal-derecha"></div>
		</div>

		<!-- BI · BC · BD -->
		<footer class="legal-pie">
			<div>
				{#if anterior}
					<a href={anterior.ruta} rel="prev"><Icon name="ArrowLeft" /> {anterior.titulo}</a>
				{/if}
			</div>
			<nav aria-label="Documentos legales" class="legal-entre">
				{#each ORDEN as o (o.clave)}
					<a
						href={o.ruta}
						aria-current={o.clave === key ? 'page' : undefined}
					>
						{o.titulo}
					</a>
				{/each}
			</nav>
			<div>
				<button type="button" class="legal-boton" onclick={arriba}
					><Icon name="ArrowUp" /> Volver arriba</button
				>
			</div>
		</footer>
	</div>
{/if}

<style>
	.legal {
		max-width: 72rem;
		margin-inline: auto;
		padding: 1.5rem 1rem 3rem;
	}
	.legal-cabecera {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		gap: 1rem;
		padding-block: 0.5rem 1.5rem;
	}
	.legal-logo {
		justify-self: start;
		font-family: var(--font-display);
		font-size: var(--text-display-sm); /* peldaño display-sm (DIS-02) */
		font-weight: 900;
		text-transform: uppercase;
		color: var(--color-brand-ink);
	}
	.legal-punto {
		display: inline-block;
		width: 6px;
		height: 6px;
		margin-left: 2px;
		border-radius: var(--radius-full);
		background: var(--color-senal);
		vertical-align: super;
	}
	.legal-titulo {
		text-align: center;
	}
	.legal-h1 {
		font-family: var(--font-display);
		font-size: var(--text-display-lg);
		line-height: 1.2;
	}
	.legal-version {
		font-size: var(--text-caption);
		color: var(--color-ink-600);
	}
	.legal-actiones {
		justify-self: end;
		display: flex;
		gap: 0.5rem;
	}
	.legal-boton {
		display: inline-flex;
		align-items: center;
		min-height: 44px;
		padding: 0.5rem 1rem;
		border: 1px solid var(--color-ink-300);
		border-radius: var(--radius-md);
		background: var(--color-paper-raised);
	}
	.legal-boton--fuerte {
		background: var(--color-brand);
		border-color: var(--color-brand);
		color: var(--color-paper-raised);
		font-weight: 600;
	}
	.legal-acordeon {
		display: none;
		margin-bottom: 1rem;
	}
	.legal-acordeon summary {
		min-height: 44px;
		cursor: pointer;
		font-weight: 600;
	}
	.legal-cuerpo {
		display: grid;
		grid-template-columns: 240px minmax(0, 1fr) 1fr;
		gap: 2rem;
		align-items: start;
	}
	.legal-indice {
		position: sticky;
		top: 5rem;
		width: 240px;
	}
	.legal-indice ol {
		display: grid;
		gap: 0.25rem;
	}
	.legal-indice a {
		display: block;
		padding: 0.5rem 0.75rem;
		border-radius: var(--radius-md);
		color: var(--color-ink-700);
	}
	.legal-indice a[aria-current='true'] {
		background: var(--color-brand-soft);
		color: var(--color-brand);
		font-weight: 600;
	}
	.legal-texto {
		max-width: 68ch;
		font-size: var(--text-body-lg);
		line-height: 1.6;
	}
	.legal-aviso {
		border: 1px solid var(--color-warning);
		background: color-mix(in srgb, var(--color-warning) 10%, transparent);
		padding: 0.75rem;
		font-size: var(--text-body);
	}
	.legal-intro {
		margin-block: 1rem;
	}
	.legal-seccion {
		margin-block: 1.5rem;
		scroll-margin-top: 5rem;
	}
	.legal-h2 {
		font-family: var(--font-display);
		font-size: var(--text-display-sm);
		margin-bottom: 0.5rem;
	}
	.legal-ancla {
		margin-left: 0.5rem;
		color: var(--color-ink-500);
	}
	.legal-ancla:hover {
		color: var(--color-brand);
	}
	.legal-aceptar {
		margin-top: 2rem;
		display: grid;
		gap: 0.75rem;
	}
	.legal-casilla {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		cursor: pointer;
	}
	.legal-casilla input {
		width: 1.1rem;
		height: 1.1rem;
	}
	.legal-aceptar-fila {
		display: flex;
		gap: 0.75rem;
		flex-wrap: wrap;
	}
	.legal-derecha {
		min-width: 0;
	}
	.legal-pie {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		gap: 1rem;
		align-items: center;
		margin-top: 3rem;
		padding-top: 1.5rem;
		border-top: 1px solid var(--color-ink-200);
	}
	.legal-pie > div:last-child {
		justify-self: end;
	}
	.legal-entre {
		display: flex;
		gap: 1rem;
		justify-content: center;
	}
	.legal-entre a[aria-current='page'] {
		font-weight: 700;
		color: var(--color-brand);
	}
	@media (max-width: 60rem) {
		.legal-cabecera {
			grid-template-columns: 1fr;
			text-align: center;
		}
		.legal-logo,
		.legal-actiones {
			justify-self: center;
		}
		.legal-acordeon {
			display: block;
		}
		.legal-cuerpo {
			grid-template-columns: minmax(0, 1fr);
		}
		.legal-indice,
		.legal-derecha {
			display: none;
		}
		.legal-pie {
			grid-template-columns: 1fr;
			text-align: center;
		}
		.legal-pie > div:last-child {
			justify-self: center;
		}
	}
	@media print {
		.legal-cabecera :is(.legal-actiones),
		.legal-acordeon,
		.legal-indice,
		.legal-pie,
		.legal-ancla,
		.legal-aceptar {
			display: none !important;
		}
		.legal {
			max-width: none;
			padding: 0;
		}
		.legal-cuerpo {
			display: block;
		}
		.legal-texto {
			max-width: none;
		}
	}
</style>
