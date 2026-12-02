<!--
TYPE: Functional
ROLE: Página de alta/edición de postas (chrome mínimo + composer)
RESPONSIBILITY: Volver, título, estado del borrador y el composer
MAIN OPERATION: Envuelve PostForm y redirige al detalle ante éxito
-->
<script lang="ts">
	/**
	 * @component PostEditorPage
	 * @description Chrome mínimo: Volver + título + estado del borrador.
	 *              El composer (PostForm) trae su propio botón Publicar.
	 */
	import { goto } from '$app/navigation';
	import PostForm from '$lib/features/postas/PostForm.svelte';
	import Button from '$lib/diseno/primitives/Button.svelte';
	import EstadoVista from '$lib/diseno/primitives/ViewState.svelte';
	import Icon from '$lib/diseno/primitives/Icon.svelte';
	import { askConfirm } from '$lib/diseno/primitives/confirm.svelte';
	import {haceCuanto} from '$lib/features/postas/borrador';
	import { toast } from '$lib/stores.svelte';
	import type { Post } from '$lib/dominio/post';

	type Props = {
		mode: 'crear' | 'editar';
		initial?: Post | null;
		loading?: boolean;
		sinPermiso?: boolean;
		borradorKey?: string | null;
	};

	let { mode, initial = null, loading = false, sinPermiso = false, borradorKey = null }: Props = $props();

	let sucio = $state(false);
	let guardadoEn: number | null = $state(null);
	let ahora = $state(Date.now());

	const tituloPagina = $derived(mode === 'editar' ? 'Editar publicación' : 'Publicar');
	let borradorTexto = $derived(
		guardadoEn ? `Borrador guardado ${haceCuanto(guardadoEn, ahora)}` : sucio ? 'Cambios sin guardar' : ''
	);

	// Propósito: refresca el "hace N s" sin re-render del formulario.
	$effect(() => {
		const t = setInterval(() => (ahora = Date.now()), 5000);
		return () => clearInterval(t);
	});

	// Propósito: salir con cambios pide confirmación; sin cambios sale directo.
	const salir = async () => {
		if (sucio) {
			const ok = await askConfirm({
					title: 'Salir sin publicar',
					message: 'Tenés cambios sin publicar. El borrador queda guardado en este navegador.',
					okLabel: 'Salir igual'
				});
			if (!ok) return;
		}
		if (mode === 'editar' && initial) await goto(`/inicio?post=${initial.id}`);
		else await goto('/inicio');
	}

	// Propósito: éxito cae al inline del feed con toast (createAction ya avisó).
	const alExito = async (p: Post) => {
		await goto(`/inicio?post=${p.id}`);
	}
</script>

<svelte:head><title>{tituloPagina} — Posta</title></svelte:head>

<section class="mx-auto w-full max-w-reading px-4 py-6">
	<EstadoVista
		cargando={loading}
		error={null}
		vacio={sinPermiso}
		titleVacio="Esta publicación ya no existe"
		textVacio="Capaz se borró, venció o no tenés permiso para editarla."
		etiquetaActionVacio="Volver al feed"
		onactionVacio={() => goto('/inicio')}
	>
		<div class="mb-4 flex min-h-[44px] flex-wrap items-center justify-between gap-2 border-b border-ink-200 pb-3">
			<div class="flex items-center gap-2">
				<Button variant="ghost" size="sm" onclick={() => void salir()}><Icon name="ArrowLeft" /> Volver</Button>
				<h1 class="font-display text-lg font-semibold text-ink-900">{tituloPagina}</h1>
			</div>
			{#if borradorTexto}
				<p class="text-caption text-ink-600" role="status">{borradorTexto}</p>
			{/if}
		</div>

		{#if mode === 'editar' && initial}
			<PostForm
				mode="editar"
				{initial}
				onModified={(s) => (sucio = s)}
				onInvalid={(m) => toast.show('error', m)}
				onCreated={alExito}
				onEdited={alExito}
				onCancel={() => void salir()}
			/>
		{:else}
			<PostForm
				{borradorKey}
				onModified={(s) => (sucio = s)}
				onSaved={(en) => (guardadoEn = en)}
				onInvalid={(m) => toast.show('error', m)}
				onCreated={alExito}
				onCancel={() => void salir()}
			/>
		{/if}
	</EstadoVista>
</section>
