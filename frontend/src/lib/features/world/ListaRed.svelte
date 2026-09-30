<!--
  @component ListaRed
  @description Lista paginada de seguidores o seguidos con el botón Seguir
  de cada persona; 404 (cuenta privada) se muestra como candado, no como error.
-->
<script lang="ts">
	import { worldApi, type RenglonRed } from '$lib/features/world/api';
	import BotonSeguir from '$lib/features/world/BotonSeguir.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import EstadoVista from '$lib/design-system/primitives/EstadoVista.svelte';
	import ListaInfinita from '$lib/design-system/primitives/ListaInfinita.svelte';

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
	<EstadoVista
		cargando={false}
		error={null}
		vacio={false}
		tituloVacio=""
		textoVacio=""
		sinPermiso={true}
		textoSinPermiso="Solo sus seguidores pueden ver esta lista."
	>
		<span></span>
	</EstadoVista>
{:else}
	<EstadoVista
		cargando={cargando && filas.length === 0}
		error={fallo && filas.length === 0 ? 'No se pudo cargar la lista.' : null}
		vacio={filas.length === 0 && !cargando && !fallo}
		tituloVacio="Lista vacía"
		textoVacio="{username} todavía no tiene {lado === 'seguidores' ? 'seguidores' : 'seguidos'}."
		onreintentar={() => cargarMas()}
	>
		<ListaInfinita cargandoMas={cargando} hayMas={hayMas} errorMas={fallo ? 'fallo' : null} onmas={() => cargarMas()} onreintentar={() => cargarMas()}>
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
		</ListaInfinita>
	</EstadoVista>
{/if}
