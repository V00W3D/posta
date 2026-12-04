<!--
TYPE: Functional
ROLE: Lista privada de ofertas de una venta (solo el autor la ve).
RESPONSIBILITY: Muestra quién ofertó y con qué monto (cierra el gap 132).
MAIN OPERATION: Ninguna propia; sale por offersApi.
-->
<script lang="ts">
	import { offersApi } from '$lib/features/postas';
	import { formatPrice } from '$lib/utils';
	import { toast } from '$lib/stores.svelte';

	type Offer = { user_id: string; username: string; monto: string | null; creado_en: string };

	type Props = {
		postId: string;
	};

	let { postId }: Props = $props();

	let offers = $state<Offer[]>([]);
	let loading = $state(true);

	$effect(() => {
		(async () => {
			try {
				const r = await offersApi.list(postId);
				offers = r.ofertas;
			} catch (err) {
				toast.error(err, 'cargar las ofertas.');
			} finally {
				loading = false;
			}
		})();
	});

	const priceOf = (m: string | null): string => {
		const n = Number(m);
		return m !== null && Number.isFinite(n) ? formatPrice(n) : 'sin monto';
	};
</script>

<section aria-label="Ofertas">
	<h3>Ofertas ({offers.length})</h3>
	{#if loading}
		<p>Cargando…</p>
	{:else if offers.length === 0}
		<p>Todavía nadie ofertó. Compartí la venta para moverla.</p>
	{:else}
		<ul>
			{#each offers as o (o.user_id)}
				<li>@{o.username} — {priceOf(o.monto)}</li>
			{/each}
		</ul>
	{/if}
</section>
