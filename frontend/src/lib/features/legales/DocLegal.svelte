<script lang="ts">
	/**
	 * @component DocLegal
	 * @description Muestra un documento legal público con su aviso provisorio.
	 *              Si `pendiente` es true, ofrece el botón de aceptar la versión
	 *              vigente (con sesión) y redirige al destino pedido.
	 */
	import { goto } from '$app/navigation';
	import { legalesApi, type DocLegal } from '$lib/features/legales/api';
	import { createResource } from '$lib/core/async.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';

	interface Props {
		clave: 'terminos' | 'privacidad' | 'normas';
		pendiente?: boolean;
		destino?: string;
	}

	let { clave, pendiente = false, destino = '/mapa' }: Props = $props();

	// Propósito: baja el doc de la fuente única (backend versionado), sin texto propio.
	const doc = createResource<DocLegal>(() => legalesApi.doc(clave));
	$effect(() => {
		void doc.load();
	});

	let aceptando = $state(false);

	// Propósito: guarda la aceptación vigente y sigue al destino; falla con toast.
	async function aceptar(): Promise<void> {
		aceptando = true;
		try {
			await legalesApi.aceptar();
			toast.show('success', '¡Gracias! Ya aceptaste los términos vigentes.');
			await goto(destino);
		} catch {
			toast.show('error', 'No se pudo guardar tu aceptación. Reintentá.');
		} finally {
			aceptando = false;
		}
	}
</script>

{#if doc.loading}
	<p role="status">Cargando…</p>
{:else if doc.error}
	<p role="alert">
		No se pudo cargar el documento.
		<button class="underline" onclick={() => doc.reload()}>Reintentá</button>
	</p>
{:else if doc.data}
	<article class="mx-auto w-full max-w-2xl space-y-4 px-4 py-8">
		<p role="note" class="border border-warning bg-warning/10 p-3 text-body">
			{doc.data.aviso}
		</p>
		<h1 class="font-display text-display">{doc.data.titulo}</h1>
		<p class="text-caption text-ink-600">Versión {doc.data.version} · vigente desde {doc.data.vigencia}</p>
		<p class="whitespace-pre-line text-body">{doc.data.cuerpo}</p>
		{#if pendiente}
			<div class="flex gap-2">
				<Button variant="brand" size="md" loading={aceptando} disabled={aceptando} onclick={aceptar} class="min-h-[44px]">
					{aceptando ? 'Guardando…' : 'Acepto los términos vigentes'}
				</Button>
			</div>
		{/if}
	</article>
{/if}
