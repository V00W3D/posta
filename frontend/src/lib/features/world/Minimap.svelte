<script lang="ts">
	/**
	 * @component Minimapa
	 * @description Vista pájaro de la ciudad: puntos por parcela y rectángulo
	 *              de lo visible. Click/tap salta a esa zona (onviaje).
	 */
	import type { Parcela } from '$lib/features/world/api';

	type Props = {
		parcelas: Parcela[];
		visible: { x0: number; y0: number; x1: number; y1: number } | null;
		onviaje?: (p: { x: number; y: number }) => void;
	};

	let { parcelas, visible, onviaje }: Props = $props();

	const W = 120;
	const H = 84;
	let minX = $derived(parcelas.length ? Math.min(...parcelas.map((p) => p.plot.x)) : 0);
	let minY = $derived(parcelas.length ? Math.min(...parcelas.map((p) => p.plot.y)) : 0);
	let maxX = $derived(parcelas.length ? Math.max(...parcelas.map((p) => p.plot.x)) : 8);
	let maxY = $derived(parcelas.length ? Math.max(...parcelas.map((p) => p.plot.y)) : 8);

	const esc = (vx: number, vy: number): [number, number] => {
		const rx = Math.max(1, maxX - minX + 3);
		const ry = Math.max(1, maxY - minY + 3);
		return [((vx - minX + 1) / rx) * W, ((vy - minY + 1) / ry) * H];
	}

	const alClick = (e: MouseEvent) => {
		const el = e.currentTarget as SVGSVGElement;
		const r = el.getBoundingClientRect();
		const px = ((e.clientX - r.left) / Math.max(1, r.width)) * W;
		const py = ((e.clientY - r.top) / Math.max(1, r.height)) * H;
		const rx = Math.max(1, maxX - minX + 3);
		const ry = Math.max(1, maxY - minY + 3);
		onviaje?.({ x: Math.round((px / W) * rx + minX - 1), y: Math.round((py / H) * ry + minY - 1) });
	}

	// Propósito: el teclado viaja al centro de la zona visible (no hay cursor).
	const alTecla = (e: KeyboardEvent) => {
		if (e.key !== 'Enter' && e.key !== ' ') return;
		e.preventDefault();
		onviaje?.({ x: Math.round((minX + maxX) / 2), y: Math.round((minY + maxY) / 2) });
	}
</script>

<svg
	viewBox={`0 0 ${W} ${H}`}
	class="h-20 w-28 cursor-pointer rounded-md border border-ink-300 bg-paper"
	role="button"
	aria-label="Minimapa de la ciudad con la zona visible"
	onclick={alClick}
	onkeydown={alTecla}
	tabindex={0}
>
	{#each parcelas.slice(0, 500) as p (p.username)}
		{@const [cx, cy] = esc(p.plot.x, p.plot.y)}
		<circle cx={cx} cy={cy} r={p.tipo === 'grupo' ? 2.4 : 1.6} fill={p.tipo === 'grupo' ? 'var(--color-ink-900)' : 'var(--color-brand)'} />
	{/each}
	{#if visible}
		{@const [ax, ay] = esc(visible.x0, visible.y0)}
		{@const [bx, by] = esc(visible.x1, visible.y1)}
		<rect x={Math.min(ax, bx)} y={Math.min(ay, by)} width={Math.max(2, Math.abs(bx - ax))} height={Math.max(2, Math.abs(by - ay))} fill="none" stroke="var(--color-brand)" stroke-width="1.5" rx="1" />
	{/if}
</svg>
