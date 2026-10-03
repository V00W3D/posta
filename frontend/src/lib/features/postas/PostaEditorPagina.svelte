<!--
TYPE: Functional
ROLE: Editor de postas UI-09 — chrome de 2 columnas con preview viva
RESPONSIBILITY: Cabecera AI/AC/AD, pasos clicables, preview sticky Feed|Mapa|Detalle y estados
MAIN OPERATION: Envuelve PostaForm (crear o editar) y redirige al detalle ante éxito
-->
<script lang="ts">
	/**
	 * @component PostaEditorPagina
	 * @description Chrome UI-09: AI Volver+Cancelar/título, AC pasos clicables,
	 *              AD borrador+Publicar; CC PostaForm; CD preview viva sticky
	 *              (Papelito tarjeta/mini/completo); BI borrador, BD Publicar.
	 *              Celular: pasos en fila + preview en desplegable.
	 */
	import { goto } from '$app/navigation';
	import PostaForm from '$lib/features/postas/PostaForm.svelte';
	import Papelito from '$lib/features/postas/Papelito.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import EstadoVista from '$lib/design-system/primitives/EstadoVista.svelte';
	import Icono from '$lib/design-system/primitives/Icono.svelte';
	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';
	import { haceCuanto } from '$lib/features/postas/borrador';
	import { toast } from '$lib/stores/toast.svelte';
	import type { Posta } from '$lib/domain/posta';

	type Props = {
		modo: 'crear' | 'editar';
		inicial?: Posta | null;
		cargando?: boolean;
		sinPermiso?: boolean;
		borradorKey?: string | null;
	};

	let { modo, inicial = null, cargando = false, sinPermiso = false, borradorKey = null }: Props = $props();

	let vista: Posta | null = $state(null);
	let sucio = $state(false);
	let guardadoEn: number | null = $state(null);
	let pasoError: string | null = $state(null);
	let vistaModo: 'tarjeta' | 'mini' | 'completo' = $state('tarjeta');
	let ahora = $state(Date.now());

	const PASOS = [
		{ n: 1, nombre: 'Categoría', ancla: 'paso-1' },
		{ n: 2, nombre: 'Contenido', ancla: 'paso-2' },
		{ n: 3, nombre: 'Lugar', ancla: 'paso-3' },
		{ n: 4, nombre: 'Estilo y publicar', ancla: 'paso-4' }
	];

	const tituloPagina = $derived(modo === 'editar' ? 'EDITAR PAPELITO' : 'PUBLICAR UN PAPELITO');
	// Propósito: el Publicar de cabecera se habilita con lo mínimo (categoría+título);
	// la validación completa vive en PostaForm y avisa por campo.
	const faltaRazon = (v: Posta | null): string | null => {
		if (!v || !v.categoria) return 'Falta la categoría';
		const t = v.titulo.trim();
		if (!t || t === 'Título del papelito') return 'Falta el título';
		return null;
	}
	let falta = $derived(faltaRazon(vista));
	// Propósito: en editar, sin cambios no se guarda (la card pide botón deshabilitado).
	let deshabilitado = $derived(!!falta || (modo === 'editar' && !sucio));
	let borradorTexto = $derived(guardadoEn ? `Borrador guardado ${haceCuanto(guardadoEn, ahora)}` : sucio ? 'Cambios sin guardar' : 'Sin cambios');

	// Propósito: refresca el "hace N s" sin re-render del formulario.
	$effect(() => {
		const t = setInterval(() => (ahora = Date.now()), 5000);
		return () => clearInterval(t);
	});

	// Propósito: ir al paso y dejar el foco en su primer campo (error+foco).
	const irAPaso = (ancla: string) => {
		const el = document.getElementById(ancla);
		el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
		const campo = el?.querySelector<HTMLElement>('input, textarea, select, button');
		// El foco espera al scroll para no pelear con el movimiento.
		setTimeout(() => campo?.focus({ preventScroll: true }), 350);
	}

	// Propósito: ante un error de validación, marca el paso y enfoca.
	// Lugar (3) si habla de punto/ubicación/zona; Contenido (2) en el resto.
	const alInvalido = (mensaje: string) => {
		const esLugar = /punto|ubicación|zona|verific/i.test(mensaje);
		pasoError = esLugar ? 'paso-3' : 'paso-2';
		irAPaso(pasoError);
	}

	// Propósito: Publicar de cabecera/pie: dispara el submit real del formulario.
	const publicar = () => {
		pasoError = null;
		const form = document.getElementById('posta-form') as HTMLFormElement | null;
		form?.requestSubmit();
	}

	// Propósito: salir con cambios pide confirmación; sin cambios sale directo.
	const salir = async () => {
		if (sucio) {
			const ok = await confirmDialog
				.request({
					title: 'Salir sin publicar',
					message: 'Tenés cambios sin publicar. El borrador queda guardado en este navegador.',
					okLabel: 'Salir igual'
				})
				.catch(() => false);
			if (!ok) return;
		}
		if (modo === 'editar' && inicial) await goto(`/postas/${inicial.id}`);
		else await goto('/feed');
	}

	// Propósito: éxito cae al detalle con toast (createAction ya avisó).
	const alExito = async (p: Posta) => {
		await goto(`/postas/${p.id}`);
	}

	const pedirBorrador = () => {
		window.dispatchEvent(new CustomEvent('posta-guardar-borrador'));
		toast.show('success', 'Borrador guardado en este navegador');
	}
</script>

<svelte:head><title>{tituloPagina} — Posta</title></svelte:head>

<main class="mx-auto max-w-7xl px-4 py-6">
	<EstadoVista
		{cargando}
		error={null}
		vacio={sinPermiso}
		tituloVacio="Este papelito ya no está clavado"
		textoVacio="Capaz se borró, venció o no tenés permiso para editarlo."
		etiquetaAccionVacio="Volver al feed"
		onaccionVacio={() => goto('/feed')}
	>
		<!-- AI / AC / AD -->
		<div data-cabecera-contenido class="flex flex-wrap items-center justify-between gap-3 border-b border-ink-200 pb-4">
			<div class="flex min-h-[44px] items-center gap-2" aria-label="Volver y cancelar">
				<Button variant="ghost" size="sm" onclick={() => void salir()}><Icono nombre="ArrowLeft" /> Volver</Button>
				<h1 class="font-display text-lg font-semibold text-ink-900">{tituloPagina}</h1>
			</div>
			<nav class="flex min-h-[44px] items-center gap-1 overflow-x-auto" aria-label="Pasos del formulario">
				{#each PASOS as p}
					<button
						type="button"
						class="flex min-h-[44px] shrink-0 items-center gap-1.5 px-2 text-body {pasoError === p.ancla ? 'font-semibold text-danger' : 'text-ink-700 hover:text-ink-900'}"
						aria-current={pasoError === p.ancla ? 'step' : undefined}
						onclick={() => irAPaso(p.ancla)}
					>
						<span
							class="flex h-6 w-6 items-center justify-center rounded-full text-caption font-semibold {pasoError === p.ancla ? 'bg-danger text-white' : 'bg-ink-200 text-ink-700'}"
							aria-hidden="true">{p.n}</span>
						{p.nombre}
					</button>
				{/each}
			</nav>
			<div class="flex min-h-[44px] items-center gap-2" aria-label="Borrador y publicar">
				<p class="text-caption text-ink-600" role="status">{borradorTexto}</p>
				<Button variant="brand" size="sm" disabled={deshabilitado} title={falta ?? 'Publicar el papelito'} onclick={publicar}>
					{modo === 'editar' ? 'Guardar' : 'Publicar'}
				</Button>
			</div>
		</div>

		<!-- CC / CD -->
		<div class="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
			<div class="mx-auto w-full max-w-[640px]" aria-label="Formulario">
				{#if modo === 'editar' && inicial}
					<PostaForm
						modo="editar"
						{inicial}
						oncambio={(v) => (vista = v)}
						onmodificado={(s) => (sucio = s)}
						oninvalido={alInvalido}
						oncreated={alExito}
						oneditado={alExito}
						oncancel={() => void salir()}
					/>
				{:else}
					<PostaForm
						{borradorKey}
						oncambio={(v) => (vista = v)}
						onmodificado={(s) => (sucio = s)}
						onguardado={(en) => (guardadoEn = en)}
						oninvalido={alInvalido}
						oncreated={alExito}
						oncancel={() => void salir()}
					/>
				{/if}

				<!-- BI / BC / BD -->
				<div class="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-ink-200 pt-5">
					<Button variant="secondary" onclick={pedirBorrador}>Guardar borrador</Button>
					<div class="flex gap-2">
						<Button variant="ghost" onclick={() => void salir()}>Cancelar</Button>
						<Button variant="brand" disabled={deshabilitado} title={falta ?? 'Publicar el papelito'} onclick={publicar}>
							{modo === 'editar' ? 'Guardar cambios' : 'Publicar'}
						</Button>
					</div>
				</div>
			</div>

			<!-- CD: preview viva sticky -->
			<aside class="hidden w-full max-w-[360px] lg:sticky lg:top-4 lg:block" aria-label="Vista previa">
				<div class="flex items-center justify-between" role="group" aria-label="Tamaño de la vista previa">
					<p class="type-kicker">Cómo queda</p>
					<div class="flex gap-1">
						{#each [{ v: 'tarjeta', l: 'Feed' }, { v: 'mini', l: 'Mapa' }, { v: 'completo', l: 'Detalle' }] as o}
							<button
								type="button"
								class="min-h-[44px] px-2 text-caption font-semibold {vistaModo === o.v ? 'text-brand underline' : 'text-ink-600'}"
								aria-pressed={vistaModo === o.v}
								onclick={() => (vistaModo = o.v as typeof vistaModo)}
							>
								{o.l}
							</button>
						{/each}
					</div>
				</div>
				<div class="mt-2">
					{#if vista}
						<Papelito posta={vista} tamano={vistaModo} />
					{:else}
						<p class="border border-dashed border-ink-200 p-4 text-body text-ink-600">Empezá a escribir y acá ves tu papelito.</p>
					{/if}
				</div>
			</aside>

			<!-- Celular: preview en hoja desplegable -->
			<details class="lg:hidden" aria-label="Vista previa">
				<summary class="inline-flex min-h-[44px] cursor-pointer items-center gap-1 font-semibold text-brand">
					Ver cómo queda
				</summary>
				<div class="mt-2 border-t border-ink-200 pt-3">
					{#if vista}
						<Papelito posta={vista} tamano="tarjeta" />
					{:else}
						<p class="text-body text-ink-600">Empezá a escribir y acá ves tu papelito.</p>
					{/if}
				</div>
			</details>
		</div>
	</EstadoVista>
</main>
