<script lang="ts">
	/**
	 * @component Page
	 * @description Memoria (IA-06): lo que la IA guarda de vos — veredictos
	 * de tus postas, tratos de tus directos y tu reputación. Opt-in:
	 * apagada muestra cómo prenderla desde Ajustes.
	 */
	import { http } from '$lib/core/http';
	import { session } from '$lib/stores/session.svelte';
	import ViewState from '$lib/design-system/primitives/ViewState.svelte';
	import { caida } from '$lib/voz/messages';

	type Veredicto = {
		postId: string;
		title: string;
		kind: string;
		winner: string | null;
		percent: number | null;
		votes: number;
	};
	type Trato = { kind: string; severity: string; with: string; text: string | null; at: string };
	type Repu = { rubro: string; bien: number; mal: number };
	type Memoria = { enabled: boolean; veredictos?: Veredicto[]; tratos?: Trato[]; reputacion?: Repu[] };

	let memo = $state<Memoria | null>(null);
	let loading = $state(true);
	let error = $state<string | null>(null);

	const load = async (): Promise<void> => {
		loading = true;
		error = null;
		try {
			memo = await http.get<Memoria>('/cuenta/memoria');
		} catch {
			error = caida('cargar la memoria.');
		} finally {
			loading = false;
		}
	};

	// Propósito: esperar a session.refresh() del layout antes de decidir;
	// el polling con setTimeout parpadeaba y podía dejar loading colgado.
	let sessionReady = $state(false);
	$effect(() => {
		if (!session.isLoading() && !sessionReady) {
			sessionReady = true;
			if (session.isAuthenticated()) void load();
			else {
				error = 'Iniciá sesión para ver tu memoria.';
				loading = false;
			}
		}
	});

</script>

<svelte:head><title>Memoria — Posta</title></svelte:head>

<div class="mx-auto w-full max-w-2xl py-4">
	<h1 class="font-display text-xl font-bold">Memoria</h1>
	<p class="mt-1 text-body text-ink-600">Lo que la IA guarda de vos: veredictos de tus postas, acuerdos de tus directos y tu reputación.</p>
	{#if loading}
		<ViewState cargando={true} error={null} vacio={false} titleVacio="" textVacio="">
			<p>Cargando memoria…</p>
		</ViewState>
	{:else if error}
		<ViewState cargando={false} error={error} vacio={false} titleVacio="" textVacio="" onreintentar={load}>
			<p>No se pudo cargar.</p>
		</ViewState>
	{:else if memo && !memo.enabled}
		<div class="mt-4 border border-ink-300 bg-paper-raised p-4">
			<p class="text-body">La Memoria está apagada. <a href="/ajustes/privacidad" class="font-semibold text-brand">Prendela desde Ajustes</a> para ver lo que la IA registra de tu actividad.</p>
			<a href="/ajustes/privacidad" class="mt-2 inline-block bg-senal px-4 py-2 font-semibold text-on-senal">Ir a Ajustes</a>
		</div>
	{:else if memo?.enabled}
		<section class="mt-4" aria-label="Tu reputación">
			<h2 class="font-bold">Reputación</h2>
			{#if !memo.reputacion || memo.reputacion.length === 0}
				<p class="mt-1 text-body text-ink-600">Todavía sin movimientos.</p>
			{:else}
				<ul class="mt-1 flex flex-col gap-1">
					{#each memo.reputacion as r}
						<li class="border border-ink-300 bg-paper-raised px-3 py-2 text-body"><span class="capitalize">{r.rubro}</span>: {r.bien} bien · {r.mal} mal</li>
					{/each}
				</ul>
			{/if}
		</section>
		<section class="mt-4" aria-label="Veredictos de tus postas">
			<h2 class="font-bold">Veredictos de tus postas</h2>
			{#if !memo.veredictos || memo.veredictos.length === 0}
				<p class="mt-1 text-body text-ink-600">Sin veredictos todavía.</p>
			{:else}
				<ul class="mt-1 flex flex-col gap-1">
					{#each memo.veredictos as v}
						<li class="border border-ink-300 bg-paper-raised px-3 py-2 text-body">
							<a href="/postas/{v.postId}" class="font-semibold text-brand">{v.title}</a>
							<span class="text-ink-600"> — {v.kind.charAt(0).toUpperCase() + v.kind.slice(1)}{v.winner ? `: ${v.winner}` : ''}{v.percent != null ? ` (${v.percent.toFixed(1)}%)` : ''}</span>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
		<section class="mt-4" aria-label="Acuerdos de tus directos">
			<h2 class="font-bold">Acuerdos</h2>
			{#if !memo.tratos || memo.tratos.length === 0}
				<p class="mt-1 text-body text-ink-600">Sin acuerdos registrados.</p>
			{:else}
				<ul class="mt-1 flex flex-col gap-1">
					{#each memo.tratos as t}
						<li class="border border-ink-300 bg-paper-raised px-3 py-2 text-body">
							<strong>{t.kind === 'alerta' ? 'Alerta' : 'Acuerdo'}</strong> con @{t.with}
							{#if t.text}<span class="text-ink-600"> — {t.text.slice(0, 120)}</span>{/if}
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	{/if}
</div>
