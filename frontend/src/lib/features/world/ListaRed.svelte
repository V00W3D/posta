<!--
  @component ListaRed
  @description Lista paginada de seguidores o seguidos con el botón Seguir
  de cada persona; 404 (cuenta privada) se muestra como candado, no como error.
-->
<script lang="ts">
	import { worldApi, type RenglonRed } from '$lib/features/world/api';
	import BotonSeguir from '$lib/features/world/BotonSeguir.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Skeleton from '$lib/design-system/primitives/Skeleton.svelte';

	interface Props {
		username: string;
		lado: 'seguidores' | 'seguidos';
	}

	let { username, lado }: Props = $props();
	let filas = $state<RenglonRed[]>([]);
	let cargando = $state(true);
	let privada = $state(false);
	let fallo = $state(false);
	let offset = $state(0);
	const LIMITE = 20;
	let hayMas = $state(true);

	// Propósito: trae un lote y lo suma; un 404 significa red privada y se
	// muestra el candado. Si falla la red, se ofrece reintentar.
	async function cargarMas() {
		cargando = true;
		fallo = false;
		try {
			const lote =
				lado === 'seguidores'
					? await worldApi.seguidoresDe(username, LIMITE, offset)
					: await worldApi.seguidosDe(username, LIMITE, offset);
			filas = [...filas, ...lote];
			offset += lote.length;
			hayMas = lote.length === LIMITE;
		} catch (e) {
			if (e instanceof Error && 'status' in e && (e as { status: number }).status === 404)
				privada = true;
			else fallo = true;
		} finally {
			cargando = false;
		}
	}

	$effect(() => {
		filas = [];
		offset = 0;
		hayMas = true;
		privada = false;
		void cargarMas();
	});
</script>

{#if privada}
	<p class="rounded-md border border-dashed border-ink-300 p-4 text-center text-body text-ink-600">
		🔒 Solo sus seguidores pueden ver esta lista.
	</p>
{:else if filas.length === 0 && !cargando && !fallo}
	<p class="rounded-md border border-dashed border-ink-300 p-4 text-center text-body text-ink-600">
		{username} todavía no tiene {lado === 'seguidores' ? 'seguidores' : 'seguidos'}.
	</p>
{:else}
	<ul class="flex flex-col gap-2">
		{#each filas as f (f.username)}
			<li class="flex items-center gap-2 rounded-md border border-ink-300 bg-paper-raised p-2">
				<a
					href="/user/{f.username}"
					class="min-w-0 flex-1 truncate text-body font-bold underline hover:text-brand"
				>
					{f.username}
				</a>
				<BotonSeguir username={f.username} />
			</li>
		{/each}
	</ul>
	{#if cargando}
		<div class="mt-2 flex flex-col gap-2" aria-busy="true">
			<Skeleton variant="text" width="70%" />
		</div>
	{:else if fallo}
		<div class="mt-2 text-center">
			<Button variant="ghost" onclick={() => cargarMas()}>Reintentar</Button>
		</div>
	{:else if hayMas}
		<div class="mt-2 text-center">
			<Button variant="ghost" onclick={() => cargarMas()}>Ver más</Button>
		</div>
	{/if}
{/if}
