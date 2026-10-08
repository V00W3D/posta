<!--
TYPE: Functional
ROLE: Vista Módulos: las 10 fichas que explican qué es cada parte del sistema.
RESPONSIBILITY: Mostrar role, tables, screens y saltar a sus archivos.
-->
<script lang="ts">
	/**
	 * @component ModulesView
	 * @description Fichas de módulo con role, tables, screens y conteo vivo.
	 */
	import { MODULES } from '$lib/features/system/data';
	import type { LiveEntry } from '$lib/features/system/api-viva';

	type Props = { tree: LiveEntry[]; onOpen: (path: string) => void };
	let { tree, onOpen }: Props = $props();

	// Propósito: contar archivos y líneas reales por prefix de módulo.
	const count = (prefix: string): { n: number; lines: number } => {
		const own = tree.filter((e) => e.path.startsWith(prefix));
		return { n: own.length, lines: own.reduce((s, e) => s + e.lines, 0) };
	};
</script>

<div class="mt-6 grid gap-4 md:grid-cols-2">
	{#each MODULES as m}
		<article class="rounded-none border border-ink-100 bg-white p-4">
			<div class="flex items-baseline justify-between gap-2">
				<h2 class="font-display text-title font-bold text-ink-900">{m.name}</h2>
				<span class="font-mono text-caption text-ink-400">{count(m.prefix).n} archivos · {count(m.prefix).lines} líneas</span>
			</div>
			<p class="mt-2 text-body text-ink-700">{m.role}</p>
			{#if m.tables.length > 0}
				<p class="mt-3 text-caption text-white0">Guarda en: {m.tables.join(', ')}</p>
			{:else}
				<p class="mt-3 text-caption text-white0">Sin tables: puro movimiento.</p>
			{/if}
			<p class="mt-1 text-caption text-white0">Se ve en: {m.screens.join(', ')}</p>
			<div class="mt-3 flex flex-wrap gap-2">
				{#each tree.filter((e) => e.path.startsWith(m.prefix)).slice(0, 8) as e}
					<button class="rounded-none bg-ink-100 px-2 py-0.5 font-mono text-caption text-ink-600" onclick={() => onOpen(e.path)}>
						{e.path.split('/').pop()}
					</button>
				{/each}
			</div>
		</article>
	{/each}
</div>
