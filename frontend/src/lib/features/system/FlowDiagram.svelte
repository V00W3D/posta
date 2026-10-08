<!--
TYPE: Functional
ROLE: Flow diagram: one SVG main path with fail branches, better than generated diagrams.
RESPONSIBILITY: Render steps as nodes (act/check/store/end), dashed fail drops, click to select.
-->
<script lang="ts">
	/**
	 * @component FlowDiagram
	 * @description Main path left to right, fail branches below, node click selects the step.
	 */
	import type { Step } from '$lib/features/system/data';

	type Props = { steps: Step[]; picked: number; onPick: (i: number) => void };
	let { steps, picked, onPick }: Props = $props();

	const W = 148;
	const GAP = 44;
	const H = 66;
	const Y = 8;
	// Ancho total: un carril por paso más aire a los costados.
	const wide = $derived(steps.length * (W + GAP) + GAP);
	const anyFail = $derived(steps.some((s) => s.fail));
	// Alto total: reserva fila inferior solo si hay ramas de fallo.
	const high = $derived(anyFail ? 196 : 104);
	const xOf = (i: number): number => GAP + i * (W + GAP);
	const cxOf = (i: number): number => xOf(i) + W / 2;
</script>

<svg viewBox={`0 0 ${wide} ${high}`} class="w-full" role="img" aria-label="Diagrama del flujo">
	<defs>
		<marker id="punta" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
			<path d="M 0 1 L 9 5 L 0 9 z" class="fill-ink-900"></path>
		</marker>
		<marker id="punta-fallo" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
			<path d="M 0 1 L 9 5 L 0 9 z" class="fill-red-600"></path>
		</marker>
		<pattern id="puntos" width="18" height="18" patternUnits="userSpaceOnUse">
			<circle cx="1.5" cy="1.5" r="1.5" class="fill-ink-100"></circle>
		</pattern>
	</defs>

	<rect x="0" y="0" width={wide} height={high} fill="url(#puntos)" class="stroke-none"></rect>

	{#each steps as s, i}
		{@const x = xOf(i)}
		{@const cx = cxOf(i)}
		{@const live = i === picked}
		{#if i < steps.length - 1}
			<line
				x1={x + W}
				y1={Y + H / 2}
				x2={x + W + GAP}
				y2={Y + H / 2}
				class="stroke-ink-900"
				stroke-width="2"
				marker-end="url(#punta)"
			></line>
		{/if}
		{#if s.fail}
			<line
				x1={cx}
				y1={Y + H}
				x2={cx}
				y2={Y + H + 30}
				class="stroke-red-600"
				stroke-width="1.5"
				stroke-dasharray="5 4"
				marker-end="url(#punta-fallo)"
			></line>
			<g class="cursor-pointer" role="button" tabindex="0" onclick={() => onPick(i)} onkeydown={(e) => { if (e.key === 'Enter') onPick(i); }}>
				<rect
					x={cx - 62}
					y={Y + H + 32}
					width="124"
					height="40"
					class={live ? 'fill-red-600' : 'fill-white stroke-red-600'}
					stroke-width="1.5"
				></rect>
				<text x={cx} y={Y + H + 49} text-anchor="middle" font-size="12" font-weight="bold" class={live ? 'fill-white' : 'fill-red-600'}>
					{s.fail.label}
				</text>
				<text x={cx} y={Y + H + 63} text-anchor="middle" font-size="10" class={live ? 'fill-white' : 'fill-ink-500'}>
					rama de fallo
				</text>
			</g>
		{/if}
		<g class="cursor-pointer" role="button" tabindex="0" onclick={() => onPick(i)} onkeydown={(e) => { if (e.key === 'Enter') onPick(i); }}>
			{#if s.kind === 'check'}
				<polygon
					points={`${cx},${Y} ${x + W},${Y + H / 2} ${cx},${Y + H} ${x},${Y + H / 2}`}
					class={live ? 'fill-ink-900' : 'fill-white stroke-ink-900'}
					stroke-width="2"
				></polygon>
				<text x={cx} y={Y + 30} text-anchor="middle" font-size="13" font-weight="bold" class={live ? 'fill-white' : 'fill-ink-900'}>
					{s.part}
				</text>
				<text x={cx} y={Y + 46} text-anchor="middle" font-size="10" class={live ? 'fill-white' : 'fill-ink-500'}>
					decide
				</text>
			{:else}
				<rect
					x={x}
					y={Y}
					width={W}
					height={H}
					class={live ? 'fill-ink-900' : 'fill-white stroke-ink-900'}
					stroke-width={s.kind === 'end' ? 4 : 2}
				></rect>
				{#if s.kind === 'store'}
					<line x1={x} y1={Y + 14} x2={x + W} y2={Y + 14} class={live ? 'stroke-white' : 'stroke-ink-300'} stroke-width="1.5"></line>
				{/if}
				<text x={cx} y={Y + 30} text-anchor="middle" font-size="13" font-weight="bold" class={live ? 'fill-white' : 'fill-ink-900'}>
					{s.part}
				</text>
				<text x={cx} y={Y + 46} text-anchor="middle" font-size="10" class={live ? 'fill-white' : 'fill-ink-500'}>
					{s.kind === 'store' ? 'guarda' : s.kind === 'end' ? 'llegada' : `paso ${i + 1}`}
				</text>
			{/if}
			<circle cx={x + 12} cy={Y + 12} r="9" class={live ? 'fill-white' : 'fill-ink-900'}></circle>
			<text x={x + 12} y={Y + 16} text-anchor="middle" font-size="11" font-weight="bold" class={live ? 'fill-ink-900' : 'fill-white'}>
				{i + 1}
			</text>
		</g>
	{/each}
</svg>
