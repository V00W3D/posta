<script lang="ts">
	import { caida } from '$lib/voz/messages';
	/**
	 * @component DisenoPage
	 * @description Referencia visual de DIS-01 (tokens y papelitos) y DIS-03
	 * (componentes base y estados). Solo en desarrollo: en
	 * producción muestra "no existe".
	 */
	import { PAPELES_CATALOGO, papelDeCategoria } from '$lib/features/posts/note-palette';
	import { THEME } from '$lib/design-system/tokens';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Field from '$lib/design-system/primitives/Field.svelte';
	import Avatar from '$lib/design-system/primitives/Avatar.svelte';
	import Chip from '$lib/design-system/primitives/Chip.svelte';
	import Badge from '$lib/design-system/primitives/Badge.svelte';
	import Tarjeta from '$lib/design-system/primitives/Tarjeta.svelte';
	import Menu from '$lib/design-system/primitives/Menu.svelte';
	import Hoja from '$lib/design-system/primitives/Hoja.svelte';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';
	import CompartirModal from '$lib/features/ventanas/CompartirModal.svelte';
	import BloquearModal from '$lib/features/ventanas/BloquearModal.svelte';
	import { shareUrl } from '$lib/features/posts/share';
	import Tabs from '$lib/design-system/primitives/Tabs.svelte';
	import Tooltip from '$lib/design-system/primitives/Tooltip.svelte';
	import EstadoVista from '$lib/design-system/primitives/ViewState.svelte';
	import ListaInfinita from '$lib/design-system/primitives/ListaInfinita.svelte';
	import CategoryBar from '$lib/design-system/primitives/CategoryBar.svelte';
	import Skeleton from '$lib/design-system/primitives/Skeleton.svelte';
	import { toast } from '$lib/stores/toast.svelte';

	const esDev = import.meta.env.DEV;
	const pares: Array<[string, string]> = [
		['paper', THEME.paper],
		['ink-900', THEME.ink900],
		['brand', THEME.brand],
		['brand-hover', THEME.brandHover],
		['brand-active', THEME.brandActive],
		['senal', THEME.senal],
		['disabled-bg', THEME.disabledBg]
	];

	let demoModal = $state(false);
	let demoHoja = $state(false);
	let demoCompartir = $state(false);
	let demoBloquear = $state(false);
	let demoTab = $state('uno');
	let demoCategory: string | null = $state(null);
	let demoChip = $state(false);
	let demoTexto = $state('hola');
</script>

<svelte:head>
	<title>Referencia visual — Posta</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#if !esDev}
	<main class="mx-auto max-w-xl px-4 py-16 text-center">
		<h1 class="text-display">Esta página no existe</h1>
		<p class="mt-2 text-body text-ink-600">
			La referencia visual solo está disponible en desarrollo.
		</p>
	</main>
{:else}
	<main class="mx-auto max-w-3xl px-4 py-8">
		<h1 class="text-display-lg">Referencia visual (DIS-01 + DIS-03)</h1>
		<p class="type-kicker mt-1">Solo en desarrollo · no se publica</p>

		<h2 class="mt-8 text-display-sm">Color base</h2>
		<div class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
			{#each pares as [name, hex] (name)}
				<div class=" border border-ink-200 p-2">
					<div class="h-10 " style="background: {hex}"></div>
					<p class="mt-1 text-caption font-semibold">{name}</p>
					<p class="text-micro text-ink-600 tabular-nums">{hex}</p>
				</div>
			{/each}
		</div>

		<h2 class="mt-8 text-display-sm">Papelitos por categoría (7)</h2>
		<div class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
			{#each Object.entries(PAPELES_CATALOGO) as [slug, par] (slug)}
				{@const resuelto = papelDeCategoria(slug)}
				<article
					class=" border border-ink-200 p-3"
					style="background: {resuelto.tinta}; border-top: 6px solid {resuelto.cinta}"
				>
					<p class="text-caption font-bold uppercase" style="color: {resuelto.cinta}">
						{par.icono} · {slug}
					</p>
					<p class="mt-1 text-body font-semibold text-ink-900">Título de ejemplo</p>
					<p class="text-caption text-ink-600 tabular-nums">1 234 · hace 3 h</p>
				</article>
			{/each}
		</div>

		<h2 class="mt-8 text-display-sm">Tipografía</h2>
		<div class="mt-3 space-y-2 border border-ink-200 bg-paper-raised p-4">
			<p class="text-display-xl">Display XL 44</p>
			<p class="text-display-lg">Display LG 30</p>
			<p class="text-display">Display 24</p>
			<p class="text-display-sm">Display SM 20</p>
			<p class="text-body-lg">Body LG 17 · la ciudad es el protagonista y el resto es papel.</p>
			<p class="text-body">Body 15 · toda la app se ve como una sola cosa.</p>
			<p class="text-caption">Caption 12 · ayuda debajo del campo.</p>
			<p class="text-micro">Micro 11 · versión y pie.</p>
		</div>

		<h2 class="mt-8 text-display-sm">Botones: 4 variantes × 3 tamaños</h2>
		<p class="mt-1 text-caption text-ink-600">
			Principal = amarillo `senal`, uno por pantalla. Alturas 32 / 40 / 48.
		</p>
		<div class="mt-3 flex flex-wrap items-center gap-3 border border-ink-200 bg-paper-raised p-4">
			{#each ['principal', 'brand', 'secondary', 'texto', 'danger'] as v}
				<Button variant={v as 'principal'} size="md">{v}</Button>
			{/each}
		</div>
		<div class="mt-3 flex flex-wrap items-center gap-3 border border-ink-200 bg-paper-raised p-4">
			<Button variant="brand" size="sm">Chico 32</Button>
			<Button variant="brand" size="md">Medio 40</Button>
			<Button variant="brand" size="lg">Grande 48</Button>
			<Button variant="brand" loading>Publicando</Button>
			<Button variant="brand" disabled>Deshabilitado</Button>
		</div>
		<!-- Referencia de estados DIS-07 (solo markup visual, sin lógica). -->
		<div class="mt-3 flex flex-wrap items-center gap-3 border border-ink-200 bg-paper-raised p-4">
			<Button variant="brand" class="hover:bg-brand-hover">Hover (brand-hover)</Button>
			<Button variant="brand" class="bg-brand-active">Activo (brand-active)</Button>
			<Button variant="secondary" class="bg-ink-100">Hover secundario (ink-100)</Button>
			<Button variant="brand">Foco visible (con Tab)</Button>
			<Button variant="secondary" disabled>Secundario deshabilitado</Button>
			<Button variant="danger" disabled>Peligro deshabilitado</Button>
		</div>

		<h2 class="mt-8 text-display-sm">Campo con error y contador</h2>
		<div class="mt-3 border border-ink-200 bg-paper-raised p-4">
			<Field
				label="Nombre de usuario"
				ayuda="3 a 30 caracteres, sin espacios."
				error="Ese nombre de usuario ya existe"
				max={30}
				largo={24}
			>
				{#snippet children(id)}
					<input
						{id}
						type="text"
						value="juan_ya_existe"
						class="field-control field-control-error"
					/>
				{/snippet}
			</Field>
			<div class="mt-3">
				<Field label="Bio" ayuda="Contá quién sos." max={160} largo={140}>
					{#snippet children(id)}
						<input
							{id}
							type="text"
							bind:value={demoTexto}
							class="field-control"
						/>
					{/snippet}
				</Field>
			</div>
		</div>

		<h2 class="mt-8 text-display-sm">Avatar: 5 tamaños + insignias</h2>
		<div class="mt-3 flex flex-wrap items-end gap-4 border border-ink-200 bg-paper-raised p-4">
			<Avatar username="ana" tamano={24} />
			<Avatar username="beto" tamano={32} />
			<Avatar username="cami" tamano={40} esPropio />
			<Avatar username="dale" tamano={64} insignia="empresa" />
			<Avatar username="emi" tamano={96} fotoUrl={null} insignia="grupo" />
		</div>

		<h2 class="mt-8 text-display-sm">Insignia (no interactiva) vs chip (filtro)</h2>
		<div class="mt-3 flex flex-wrap items-center gap-3 border border-ink-200 bg-paper-raised p-4">
			<Badge>Empresa</Badge>
			<Badge tono="resuelta">Resuelta</Badge>
			<Badge tono="vence">Vence en 3 días</Badge>
			<Chip seleccionado={demoChip} onclick={() => (demoChip = !demoChip)}>En venta</Chip>
			<Chip>Con foto</Chip>
		</div>

		<h2 class="mt-8 text-display-sm">Tarjeta genérica</h2>
		<div class="mt-3 border border-ink-200 p-4">
			<Tarjeta>
				<p class="font-bold text-ink-900">Tarjeta simple</p>
				<p class="text-body text-ink-600">paper-raised, hairline, rectangular, 16/20.</p>
			</Tarjeta>
		</div>

		<h2 class="mt-8 text-display-sm">Menú (220 px, hoja en celular)</h2>
		<div class="mt-3 border border-ink-200 bg-paper-raised p-4">
			<Menu
				buttonLabel="Opciones"
				ariaLabel="Acciones de la posta"
				items={[
					{ label: 'Guardar', action: () => toast.show('info', 'Guardada') },
					{ label: 'Compartir', action: () => toast.show('info', 'Enlace copiado') },
					{ label: 'Reportar', danger: true, action: () => toast.show('error', 'Reportada') }
				]}
			/>
		</div>

		<h2 class="mt-8 text-display-sm">Hoja inferior (3 alturas, solo celular)</h2>
		<div class="mt-3 border border-ink-200 bg-paper-raised p-4">
			<Button variant="secondary" onclick={() => (demoHoja = true)}>Abrir hoja</Button>
			<Hoja bind:abierta={demoHoja} altura="media" titulo="Filtros">
				<p class="text-body text-ink-700">Contenido de la hoja: 96 px / 50 % / 90 %.</p>
			</Hoja>
		</div>

		<h2 class="mt-8 text-display-sm">Modal 440 / 640, foco atrapado y devuelto</h2>
		<div class="mt-3 border border-ink-200 bg-paper-raised p-4">
			<Button variant="secondary" onclick={() => (demoModal = true)}>Abrir modal</Button>
			<Modal bind:open={demoModal} title="Confirmar" ancho="normal">
				<p class="text-body text-ink-700">El foco queda atrapado y vuelve al disparador.</p>
				{#snippet pie()}
					<Button variant="secondary" onclick={() => (demoModal = false)}>Cancelar</Button>
					<Button variant="brand" onclick={() => (demoModal = false)}>Confirmar</Button>
				{/snippet}
			</Modal>
		</div>

		<h2 class="mt-8 text-display-sm">Ventanas globales UI-20 (mismo Modal 440)</h2>
		<div class="mt-3 flex flex-wrap gap-2 border border-ink-200 bg-paper-raised p-4">
			<Button
				variant="secondary"
				onclick={() =>
					void confirmDialog.request({
						title: '¿Borrar este papelito?',
						message: 'Deja de verse para todos. No se puede deshacer.',
						okLabel: 'Borrar',
						danger: true
					})}
			>
				Confirmar destructiva
			</Button>
			<Button
				variant="secondary"
				onclick={() =>
					void confirmDialog.request({
						title: '¿Dar de baja tu cuenta?',
						message: 'Tu cuenta se elimina en 30 días. Si volvés a entrar, se restaura.',
						okLabel: 'Dar de baja',
						danger: true,
						textoConfirmacion: 'BAJA'
					})}
			>
				Baja con BAJA
			</Button>
			<Button variant="secondary" onclick={() => (demoCompartir = true)}>Compartir</Button>
			<Button variant="secondary" onclick={() => (demoBloquear = true)}>Bloquear</Button>
			<CompartirModal
				bind:open={demoCompartir}
				titulo="Papelito de ejemplo"
				cuerpo="Vista previa de cómo se ve el papelito al compartirlo."
				enlace={shareUrl('demo-123', 'https://posta.example')}
			/>
			<BloquearModal
				bind:open={demoBloquear}
				username="ejemplo"
				onbloquear={() => Promise.resolve()}
				onsilenciar={() => Promise.resolve()}
			/>
		</div>

		<h2 class="mt-8 text-display-sm">Toast 360 (`role=status`, error `alert`)</h2>
		<div class="mt-3 flex flex-wrap gap-3 border border-ink-200 bg-paper-raised p-4">
			<Button variant="secondary" onclick={() => toast.show('success', 'Guardado')}>Éxito</Button>
			<Button variant="secondary" onclick={() => toast.show('error', caida('guardar'))}>Error</Button>
			<Button
				variant="secondary"
				onclick={() => toast.show('info', 'Posta borrada', undefined, 'Deshacer', () => {})}
			>
				Con Deshacer
			</Button>
		</div>

		<h2 class="mt-8 text-display-sm">Pestañas</h2>
		<div class="mt-3 border border-ink-200 bg-paper-raised p-4">
			<Tabs
				tabs={[
					{ id: 'uno', etiqueta: 'Recientes' },
					{ id: 'dos', etiqueta: 'Siguiendo' },
					{ id: 'tres', etiqueta: 'Tienda' }
				]}
				bind:activa={demoTab}
			/>
			<p class="mt-2 text-body text-ink-700">Activa: {demoTab}</p>
		</div>

		<h2 class="mt-8 text-display-sm">Barra de categorías (DIS-28)</h2>
		<div class="mt-3 border border-ink-200 bg-paper-raised">
			<CategoryBar
				selected={demoCategory}
				onSelect={(slug) => (demoCategory = slug)}
				items={[
					{ slug: 'venta_oferta', label: 'Venta u oferta', icon: 'Tag', ribbon: 'var(--color-cinta-venta_oferta)' },
					{ slug: 'objetos_perdidos', label: 'Objetos perdidos', icon: 'Search', ribbon: 'var(--color-cinta-objetos_perdidos)' },
					{ slug: 'alerta_reporte', label: 'Alerta o reporte', icon: 'TriangleAlert', ribbon: 'var(--color-cinta-alerta_reporte)' },
					{ slug: 'ayuda_mutua', label: 'Ayuda mutua', icon: 'HandHeart', ribbon: 'var(--color-cinta-ayuda_mutua)' },
					{ slug: 'propuesta', label: 'Propuesta', icon: 'Lightbulb', ribbon: 'var(--color-cinta-propuesta)' },
					{ slug: 'servicio', label: 'Servicio', icon: 'Wrench', ribbon: 'var(--color-cinta-servicio)' },
					{ slug: 'lugares', label: 'Lugares', icon: 'MapPin', ribbon: 'var(--color-cinta-lugares)' }
				]}
			/>
			<p class="p-3 text-caption text-ink-600">Elegida: {demoCategory ?? 'Todas'}</p>
		</div>

		<h2 class="mt-8 text-display-sm">EstadoVista: cargando / vacío / error / privado</h2>
		<div class="mt-3 flex flex-col gap-3 border border-ink-200 p-4">
			<EstadoVista cargando={true} error={null} vacio={false} titleVacio="" textVacio="">
				<span></span>
			</EstadoVista>
			<EstadoVista
				cargando={false}
				error={null}
				vacio={true}
				titleVacio="Todavía no hay papelitos por acá"
				textVacio="¿Publicás el primero?"
				etiquetaActionVacio="Publicar"
			>
				<span></span>
			</EstadoVista>
			<EstadoVista
				cargando={false}
				error="Se cortó la conexión. Revisá tu internet y reintentá."
				vacio={false}
				titleVacio=""
				textVacio=""
				requestId="req_demo123"
			>
				<span></span>
			</EstadoVista>
			<EstadoVista
				cargando={false}
				error={null}
				vacio={false}
				titleVacio=""
				textVacio=""
				sinPermiso={true}
			>
				<span></span>
			</EstadoVista>
		</div>

		<h2 class="mt-8 text-display-sm">Lista infinita + Skeleton 1.4 s</h2>
		<div class="mt-3 border border-ink-200 bg-paper-raised p-4">
			<ListaInfinita cargandoMas={false} hayMas={false} onmas={() => {}}>
				<Skeleton variant="rect" height="48px" />
			</ListaInfinita>
		</div>

		<h2 class="mt-8 text-display-sm">Tooltip (solo escritorio)</h2>
		<div class="mt-3 border border-ink-200 bg-paper-raised p-4">
			<Tooltip text="12 postas en 5 cajas">
				<button type="button" class="cursor-pointer underline">Ver resumen</button>
			</Tooltip>
		</div>

		<h2 class="mt-8 text-display-sm">Elevación y capas</h2>
		<div class="mt-3 flex flex-wrap gap-3">
			<div class=" bg-paper-raised p-4 shadow-sm">sm · reposo</div>
			<div class=" bg-paper-raised p-4 shadow-md">md · hover/menú</div>
			<div class=" bg-paper-raised p-4 shadow-lg">lg · modal</div>
			<div class=" bg-paper-raised p-4 shadow-lift">lift · papelito</div>
		</div>
		<p class="mt-2 text-caption text-ink-600">
			z: mapa 0 · overlay 10 · nav 30 · menú 40 · hoja 50 · toast 60 · tooltip 70
		</p>
	</main>
{/if}
