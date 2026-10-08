<!--
TYPE: Functional
ROLE: Vista Código: árbol filtrable por texto con visor del archivo elegido.
RESPONSIBILITY: Listar archivos por líneas y mostrar el content crudo.
-->
<script lang="ts">
	/**
	 * @component CodeView
	 * @description Árbol + visor: el content real como evidencia final.
	 */
	import { fetchSource, type LiveEntry } from '$lib/features/system/api-viva';

	type Props = { tree: LiveEntry[]; path: string | null; onOpen: (path: string) => void };
	let { tree, path, onOpen }: Props = $props();

	let source = $state<{ lines: number; content: string } | null>(null);
	let failure = $state<string | null>(null);

	// Propósito: cada archivo elegido trae su content del backend dev.
	$effect(() => {
		if (!path) return;
		source = null;
		failure = null;
		fetchSource(path).then(
			(f) => (source = f),
			() => (failure = 'No se pudo leer (¿backend dev corriendo?)')
		);
	});

	// Propósito: el filtro de la página también recorta el árbol.
	// (Se recibe ya filtrado desde la página vía `tree`.)
</script>

<div class="mt-6 grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
	<ul class="max-h-[70vh] divide-y divide-ink-100 overflow-auto rounded-none border border-ink-100 bg-white">
		{#each tree as e}
			<li>
				<button
					class="flex w-full items-baseline gap-2 px-3 py-1.5 text-left {e.path === path ? 'bg-ink-100' : ''}"
					onclick={() => onOpen(e.path)}
				>
					<code class="min-w-0 flex-1 truncate font-mono text-caption text-ink-800">{e.path}</code>
					<span class="shrink-0 font-mono text-caption text-ink-400">{e.lines}</span>
				</button>
			</li>
		{/each}
	</ul>
	<div class="min-w-0 rounded-none border border-ink-100 bg-ink-900 p-4">
		{#if !path}
			<p class="text-body text-ink-400">Elegí un archivo para verlo acá.</p>
		{:else if failure}
			<p class="text-body text-red-300">{failure}</p>
		{:else if !source}
			<p class="text-body text-ink-400">Leyendo {path}…</p>
		{:else}
			<p class="mb-2 font-mono text-caption text-ink-400">{path} · {source.lines} líneas</p>
			<pre class="max-h-[65vh] overflow-auto font-mono text-caption leading-relaxed text-white">{source.content}</pre>
		{/if}
	</div>
</div>
