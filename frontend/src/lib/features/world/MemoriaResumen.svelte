<script lang="ts">
	/**
	 * @component MemoriaResumen
	 * @description Tira compacta de la Memoria: reputación, últimos veredictos
	 * y tratos con enlace a /memoria. Nada si está apagada o sin datos.
	 */
	import { onMount } from 'svelte';
	import { http } from '$lib/core/http';

	type Memoria = {
		enabled: boolean;
		veredictos?: Array<{ postId: string; title: string; kind: string; winner: string | null; percent: number | null }>;
		tratos?: Array<{ kind: string; with: string; text: string | null }>;
		reputacion?: Array<{ rubro: string; bien: number; mal: number }>;
	};

	let memo = $state<Memoria | null>(null);

	onMount(() => {
		http.get<Memoria>('/cuenta/memoria').then(
			(r) => { memo = r; },
			() => { memo = null; }
		);
	});

	const bien = $derived((memo?.reputacion ?? []).reduce((a, r) => a + r.bien, 0));
	const mal = $derived((memo?.reputacion ?? []).reduce((a, r) => a + r.mal, 0));
	const nVeredictos = $derived(memo?.veredictos?.length ?? 0);
	const nAcuerdos = $derived(memo?.tratos?.length ?? 0);
</script>

{#if memo?.enabled}
	<aside class="border border-ink-300 bg-paper-raised px-3 py-2" aria-label="Tu memoria con la IA">
		<p class="text-body">
			<span class="font-bold">Memoria</span>
			<span class="text-ink-600"> · {bien} bien · {mal} mal · {nVeredictos} {nVeredictos === 1 ? 'veredicto' : 'veredictos'} · {nAcuerdos} {nAcuerdos === 1 ? 'acuerdo' : 'acuerdos'}</span>
			<a href="/memoria" class="ml-2 font-semibold text-brand">Ver</a>
		</p>
	</aside>
{/if}
