<!--
TYPE: Functional
ROLE: Vista Mapa: cada endpoint vivo agrupado por módulo, filtrable.
RESPONSIBILITY: Mostrar método+path+summary+códigos y abrir su archivo al tocar.
-->
<script lang="ts">
	/**
	 * @component MapView
	 * @description Endpoints vivos por tag con filter y salto al código.
	 */
	import type { LiveEndpoint } from '$lib/features/system/api-viva';

	type Props = { byTag: Record<string, LiveEndpoint[]>; tags: string[]; filter: string; onPick: (tag: string, clave: string, apiPath: string) => void };
	let { byTag, tags, filter, onPick }: Props = $props();

	// Propósito: el mismo filter de la página recorta endpoints por path o summary.
	const matches = (e: LiveEndpoint): boolean => {
		const q = filter.trim().toLowerCase();
		if (q.length < 2) return true;
		return `${e.method} ${e.path} ${e.summary}`.toLowerCase().includes(q);
	};

	// Propósito: último tramo del path como pista para hallar su archivo en el árbol.
	const keyOf = (path: string): string => {
		const parts = path.split('/').filter((p) => p && !p.startsWith('{'));
		return parts[parts.length - 1] ?? '';
	};
</script>

{#each tags as tag}
	{#if (byTag[tag] ?? []).some(matches)}
		<section class="mt-8">
			<h2 class="font-display text-title font-bold text-ink-900">{tag}</h2>
			<ul class="mt-3 divide-y divide-ink-100 rounded-none border border-ink-100 bg-white">
				{#each (byTag[tag] ?? []).filter(matches) as e}
					<li class="flex flex-wrap items-baseline gap-x-3 px-4 py-2">
						<span class="w-14 shrink-0 font-mono text-caption font-bold text-white0">{e.method}</span>
						<code class="font-mono text-body text-ink-900">{e.path}</code>
						<span class="w-full text-body text-ink-600 sm:w-auto sm:flex-1">{e.summary}</span>
						<span class="font-mono text-caption text-ink-400">{e.codes.join(' · ')}</span>
						<button class="font-mono text-caption text-white0 underline" onclick={() => onPick(tag, keyOf(e.path), e.path)}>ver código</button>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
{/each}
