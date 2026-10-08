<!--
TYPE: Functional
ROLE: Flow diagram: main path across FRONTEND / BACKEND / DB lanes with fail branches.
RESPONSIBILITY: Render steps as nodes in their lane, animated live edges, click to select.
-->
<script lang="ts">
	/**
	 * @component FlowDiagram
	 * @description Camino principal de izquierda a derecha por carriles; aristas vivas animadas, nodo clicable.
	 */
	import type { Step } from '$lib/features/system/data';

	type Props = { steps: Step[]; picked: number; onPick: (i: number) => void; compact?: boolean };
	let { steps, picked, onPick, compact = false }: Props = $props();

	const LANETAG: Record<string, string> = { front: 'FRONT', back: 'BACK', db: 'DB' };

	const W = 132;
	const GAP = 40;
	const H = 56;
	const GUT = 92;
	const LH = 122;
	const LANES = [
		{ id: 'front', tag: 'FRONTEND' },
		{ id: 'back', tag: 'BACKEND' },
		{ id: 'db', tag: 'DB' }
	] as const;
	const laneY = (lane: string): number => LANES.findIndex((l) => l.id === lane) * LH;
	const CW = 170;
	const CGAP = 46;
	const CH = 62;
	const CY = 8;
	const wide = $derived(GUT + steps.length * (W + GAP) + GAP);
	const high = $derived(3 * LH + 8);
	const cwide = $derived(GUT + steps.length * (CW + CGAP) + CGAP);
	const chigh = $derived(steps.some((s) => s.fail) ? 118 : 92);
	const cxOfC = (i: number): number => GUT + CGAP + i * (CW + CGAP);
	const cxMid = (i: number): number => cxOfC(i) + CW / 2;
	const xOf = (i: number): number => GUT + GAP + i * (W + GAP);
	const cxOf = (i: number): number => xOf(i) + W / 2;
	const midY = (i: number): number => laneY(steps[i]!.lane) + 16 + H / 2;
</script>

{#if compact}
<svg viewBox={`0 0 ${cwide} ${chigh}`} class="h-full w-full" role="img" aria-label="Diagrama del flujo">
	<rect x="0" y="0" width={cwide} height={chigh} fill="url(#puntos)" class="stroke-none"></rect>
	{#each steps as s, i}
		{@const x = cxOfC(i)}
		{@const cx = cxMid(i)}
		{@const live = i === picked}
		{@const done = i < picked}
		{#if i < steps.length - 1}
			<path
				d={`M ${x + CW} ${CY + CH / 2} C ${x + CW + 22} ${CY + CH / 2}, ${cxOfC(i + 1) - 22} ${CY + CH / 2}, ${cxOfC(i + 1) - 3} ${CY + CH / 2}`}
				fill="none"
				class={done || live ? 'edge-live stroke-ink-900' : 'stroke-ink-300'}
				stroke-width="2"
				marker-end="url(#punta)"
			></path>
		{/if}
		{#if s.fail}
			<line x1={cx} y1={CY + CH} x2={cx} y2={CY + CH + 12} class="stroke-red-600" stroke-width="1.5" stroke-dasharray="5 4" marker-end="url(#punta-fallo)"></line>
			<g class="cursor-pointer" role="button" tabindex="0" onclick={() => onPick(i)} onkeydown={(e) => { if (e.key === 'Enter') onPick(i); }}>
				<rect x={cx - 52} y={CY + CH + 14} width="104" height="24" class={live ? 'fill-red-600' : 'fill-white stroke-red-600'} stroke-width="1.5"></rect>
				<text x={cx} y={CY + CH + 30} text-anchor="middle" font-size="11" font-weight="bold" class={live ? 'fill-white' : 'fill-red-600'}>{s.fail.label}</text>
			</g>
		{/if}
		<g class="cursor-pointer" role="button" tabindex="0" onclick={() => onPick(i)} onkeydown={(e) => { if (e.key === 'Enter') onPick(i); }}>
			{#if s.kind === 'check'}
				<polygon points={`${cx},${CY} ${x + CW},${CY + CH / 2} ${cx},${CY + CH} ${x},${CY + CH / 2}`} class={live ? 'fill-ink-900' : 'fill-white stroke-ink-900'} stroke-width="2"></polygon>
				<text x={cx} y={CY + 28} text-anchor="middle" font-size="12" font-weight="bold" class={live ? 'fill-white' : 'fill-ink-900'}>{s.part}</text>
				<text x={cx} y={CY + 44} text-anchor="middle" font-size="10" class={live ? 'fill-white' : 'fill-ink-500'}>{LANETAG[s.lane] ?? s.lane}</text>
			{:else}
				<rect x={x} y={CY} width={CW} height={CH} class={live ? 'fill-ink-900' : done ? 'fill-ink-100 stroke-ink-900' : 'fill-white stroke-ink-900'} stroke-width={s.kind === 'end' ? 4 : 2}></rect>
				<text x={cx} y={CY + 24} text-anchor="middle" font-size="12" font-weight="bold" class={live ? 'fill-white' : 'fill-ink-900'}>{s.part}</text>
				<text x={cx} y={CY + 40} text-anchor="middle" font-size="10" class={live ? 'fill-white' : 'fill-ink-500'}>{s.kind === 'store' ? 'guarda' : s.kind === 'end' ? 'llegada' : `paso ${i + 1}`}</text>
				<text x={cx} y={CY + 54} text-anchor="middle" font-size="9" font-weight="bold" class={live ? 'fill-white' : 'fill-ink-400'}>{LANETAG[s.lane] ?? s.lane}</text>
			{/if}
			{#if live}
				<rect x={x - 4} y={CY - 4} width={CW + 8} height={CH + 8} fill="none" class="pulse stroke-ink-900" stroke-width="2"></rect>
			{/if}
			<circle cx={x + 14} cy={CY + 14} r="10" class={live ? 'fill-white' : 'fill-ink-900'}></circle>
			<text x={x + 14} y={CY + 18} text-anchor="middle" font-size="12" font-weight="bold" class={live ? 'fill-ink-900' : 'fill-white'}>{i + 1}</text>
		</g>
	{/each}
</svg>
{:else}
<svg viewBox={`0 0 ${wide} ${high}`} class="h-full w-full" role="img" aria-label="Diagrama del flujo">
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

	{#each LANES as l, li}
		<rect x="0" y={li * LH} width={wide} height={LH} class="fill-transparent stroke-ink-100" stroke-width="1"></rect>
		<text x="12" y={li * LH + 24} font-size="11" font-weight="bold" class="fill-ink-400">{l.tag}</text>
	{/each}

	{#each steps as s, i}
		{@const x = xOf(i)}
		{@const cx = cxOf(i)}
		{@const y = laneY(s.lane) + 16}
		{@const live = i === picked}
		{@const done = i < picked}
		{#if i < steps.length - 1}
			{@const x1 = x + W}
			{@const y1 = midY(i)}
			{@const x2 = xOf(i + 1)}
			{@const y2 = midY(i + 1)}
			<path
				d={`M ${x1} ${y1} C ${x1 + 20} ${y1}, ${x2 - 20} ${y2}, ${x2 - 3} ${y2}`}
				fill="none"
				class={done || live ? 'edge-live stroke-ink-900' : 'stroke-ink-300'}
				stroke-width="2"
				marker-end="url(#punta)"
			></path>
		{/if}
		{#if s.fail}
			<line
				x1={cx}
				y1={y + H}
				x2={cx}
				y2={y + H + 22}
				class="stroke-red-600"
				stroke-width="1.5"
				stroke-dasharray="5 4"
				marker-end="url(#punta-fallo)"
			></line>
			<g class="cursor-pointer" role="button" tabindex="0" onclick={() => onPick(i)} onkeydown={(e) => { if (e.key === 'Enter') onPick(i); }}>
				<rect
					x={cx - 58}
					y={y + H + 24}
					width="116"
					height="30"
					class={live ? 'fill-red-600' : 'fill-white stroke-red-600'}
					stroke-width="1.5"
				></rect>
				<text x={cx} y={y + H + 43} text-anchor="middle" font-size="11" font-weight="bold" class={live ? 'fill-white' : 'fill-red-600'}>
					{s.fail.label}
				</text>
			</g>
		{/if}
		<g class="cursor-pointer" role="button" tabindex="0" onclick={() => onPick(i)} onkeydown={(e) => { if (e.key === 'Enter') onPick(i); }}>
			{#if s.kind === 'check'}
				<polygon
					points={`${cx},${y} ${x + W},${y + H / 2} ${cx},${y + H} ${x},${y + H / 2}`}
					class={live ? 'fill-ink-900' : 'fill-white stroke-ink-900'}
					stroke-width="2"
				></polygon>
				<text x={cx} y={y + 26} text-anchor="middle" font-size="12" font-weight="bold" class={live ? 'fill-white' : 'fill-ink-900'}>
					{s.part}
				</text>
				<text x={cx} y={y + 40} text-anchor="middle" font-size="10" class={live ? 'fill-white' : 'fill-ink-500'}>
					decide
				</text>
			{:else}
				<rect
					x={x}
					y={y}
					width={W}
					height={H}
					class={live ? 'fill-ink-900' : done ? 'fill-ink-100 stroke-ink-900' : 'fill-white stroke-ink-900'}
					stroke-width={s.kind === 'end' ? 4 : 2}
				></rect>
				<text x={cx} y={y + 26} text-anchor="middle" font-size="12" font-weight="bold" class={live ? 'fill-white' : 'fill-ink-900'}>
					{s.part}
				</text>
				<text x={cx} y={y + 40} text-anchor="middle" font-size="10" class={live ? 'fill-white' : 'fill-ink-500'}>
					{s.kind === 'store' ? 'guarda' : s.kind === 'end' ? 'llegada' : `paso ${i + 1}`}
				</text>
			{/if}
			{#if live}
				<rect x={x - 4} y={y - 4} width={W + 8} height={H + 8} fill="none" class="pulse stroke-ink-900" stroke-width="2"></rect>
			{/if}
			<circle cx={x + 12} cy={y + 12} r="9" class={live ? 'fill-white' : 'fill-ink-900'}></circle>
			<text x={x + 12} y={y + 16} text-anchor="middle" font-size="11" font-weight="bold" class={live ? 'fill-ink-900' : 'fill-white'}>
				{i + 1}
			</text>
		</g>
	{/each}
</svg>
{/if}

<style>
	.edge-live {
		stroke-dasharray: 6 6;
		animation: dash 0.9s linear infinite;
	}
	@keyframes dash {
		to {
			stroke-dashoffset: -24;
		}
	}
	.pulse {
		animation: pulse 1.6s ease-in-out infinite;
	}
	@keyframes pulse {
		50% {
			stroke-opacity: 0.2;
		}
	}
</style>
