<!--
TYPE: Functional
ROLE: Sección Métricas del post con gráficos propios en SVG (POST-21)
RESPONSIBILITY: Selector qué/cómo + gráfico SVG en tinta con tabla de respaldo
MAIN OPERATION: Dibuja columnas, filas o torta desde los conteos del frontend
-->
<script lang="ts">
	/**
	 * @component PostMetrics
	 * @description Métricas deterministas del post (sin sesión se ven igual):
	 *              selector de 2 a 4 métricas y modo columnas/filas/torta,
	 *              SVG puro en tinta con un acento y tabla oculta de respaldo.
	 */
	import { buildMetricRows, pieSlices } from './metrics';

	type Props = {
		comments?: number;
		views?: number;
		reactions?: Record<string, number>;
		responseCounts?: Record<string, number>;
	};

	let { comments = 0, views = 0, reactions = {}, responseCounts = {} }: Props = $props();

	const OPTIONS = [
		{ key: 'comments', label: 'Comentarios' },
		{ key: 'reactions', label: 'Reacciones' },
		{ key: 'views', label: 'Vistos' },
		{ key: 'responses', label: 'Adhesiones' }
	] as const;

	const MODES = [
		{ key: 'columns', label: 'Columnas' },
		{ key: 'rows', label: 'Filas' },
		{ key: 'pie', label: 'Torta' }
	] as const;

	type Mode = (typeof MODES)[number]['key'];
	let selected = $state<string[]>(['comments', 'reactions', 'views', 'responses']);
	let mode = $state<Mode>('columns');

	// Propósito: alterna una métrica sin bajar de 2 ni pasar de 4.
	// Si falla la regla, no cambia nada y anuncia el motivo.
	let notice = $state('');
	const toggleKey = (key: string) => {
		if (selected.includes(key)) {
			if (selected.length <= 2) {
				notice = 'Elegí al menos 2 métricas para comparar.';
				return;
			}
			selected = selected.filter((k) => k !== key);
		} else {
			if (selected.length >= 4) return;
			selected = OPTIONS.map((o) => o.key).filter((k) => k === key || selected.includes(k));
		}
		notice = '';
	};

	let rows = $derived(buildMetricRows({ comments, views, reactions, responseCounts }, selected));
	let slices = $derived(pieSlices(rows));
	let peak = $derived(Math.max(1, ...rows.map((f) => f.value)));
	let total = $derived(rows.reduce((a, f) => a + f.value, 0));
	let summary = $derived(
		`Métricas del post: ${rows.map((f) => `${f.label} ${f.value}`).join(', ')}.`
	);

	const INKS = ['var(--color-ink-900)', 'var(--color-ink-500)', 'var(--color-ink-300)', 'var(--color-ink-700)'];
	const colorOf = (i: number): string => INKS[i % INKS.length] ?? 'var(--color-ink-900)';

	// Propósito: punto del círculo para un ángulo (torta dibujada a mano).
	const pointAt = (cx: number, cy: number, r: number, ang: number): [number, number] => {
		const rad = ((ang - 90) * Math.PI) / 180;
		return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
	};
	const arcPath = (cx: number, cy: number, r: number, from: number, to: number): string => {
		if (to - from >= 359.99)
			return `M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0`;
		const [x1, y1] = pointAt(cx, cy, r, from);
		const [x2, y2] = pointAt(cx, cy, r, to);
		return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${x2} ${y2} Z`;
	};
</script>

<section aria-label="Métricas del post" class="metricas">
	<div class="grupo" role="group" aria-label="Qué métricas ver">
		<span class="rotulo" aria-hidden="true">Qué</span>
		{#each OPTIONS as op (op.key)}
			<button
				type="button"
				class="pastilla"
				aria-pressed={selected.includes(op.key)}
				onclick={() => toggleKey(op.key)}
			>
				{op.label}
			</button>
		{/each}
	</div>
	<div class="grupo" role="group" aria-label="Cómo verlo">
		<span class="rotulo" aria-hidden="true">Cómo</span>
		{#each MODES as m (m.key)}
			<button
				type="button"
				class="pastilla"
				aria-pressed={mode === m.key}
				onclick={() => (mode = m.key)}
			>
				{m.label}
			</button>
		{/each}
	</div>
	{#if notice}
		<p class="aviso" role="status">{notice}</p>
	{/if}

	{#if total === 0}
		<p class="vacio">
			Todavía sin actividad: reacciones, comentarios, vistos y adhesiones en cero.
		</p>
	{:else if mode === 'pie'}
		<svg viewBox="0 0 200 200" role="img" aria-label={summary} class="lienzo">
			{#each slices as s, i (s.key)}
				<path
					d={arcPath(100, 100, 80, s.from, s.to)}
					fill={colorOf(i)}
					stroke="var(--color-paper-raised)"
					stroke-width="2"
				>
					<title>{s.label}: {s.value}</title>
				</path>
			{/each}
		</svg>
	{:else if mode === 'rows'}
		<svg viewBox="0 0 300 {rows.length * 44 + 8}" role="img" aria-label={summary} class="lienzo">
			{#each rows as f, i (f.key)}
				<text x="0" y={i * 44 + 18} class="etiq">{f.label}</text>
				<rect x="0" y={i * 44 + 24} width={(f.value / peak) * 220} height="14" fill={colorOf(i)}>
					<title>{f.label}: {f.value}</title>
				</rect>
				<text x={(f.value / peak) * 220 + 4} y={i * 44 + 36} class="num">{f.value}</text>
			{/each}
		</svg>
	{:else}
		<svg viewBox="0 0 300 180" role="img" aria-label={summary} class="lienzo">
			{#each rows as f, i (f.key)}
				{@const h = (f.value / peak) * 120}
				<rect x={i * 70 + 10} y={140 - h} width="44" height={h} fill={colorOf(i)}>
					<title>{f.label}: {f.value}</title>
				</rect>
				<text x={i * 70 + 32} y={156} text-anchor="middle" class="etiq">{f.label}</text>
				<text x={i * 70 + 32} y={128 - h} text-anchor="middle" class="num">{f.value}</text>
			{/each}
		</svg>
	{/if}

	<ul class="leyenda" aria-hidden="true">
		{#each rows as f, i (f.key)}
			<li><span class="muestra" style="background:{colorOf(i)}"></span>{f.label}: {f.value}</li>
		{/each}
	</ul>
	<table class="sr-only">
		<caption>Métricas del post en tabla</caption>
		<tbody>
			{#each rows as f (f.key)}
				<tr><th scope="row">{f.label}</th><td>{f.value}</td></tr>
			{/each}
		</tbody>
	</table>
</section>

<style>
	.metricas {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	.grupo {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.375rem;
	}
	.rotulo {
		font-size: var(--font-caption);
		color: var(--color-ink-600);
		margin-right: 0.25rem;
	}
	.pastilla {
		min-height: 44px;
		padding: 0 0.75rem;
		border: 1px solid var(--color-ink-300);
		background: var(--color-paper);
		color: var(--color-ink-700);
		font-size: var(--font-body);
	}
	.pastilla[aria-pressed='true'] {
		border-color: var(--color-ink-900);
		color: var(--color-ink-900);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.aviso,
	.vacio {
		font-size: var(--font-body);
		color: var(--color-ink-600);
	}
	.lienzo {
		width: 100%;
		max-width: 320px;
	}
	.etiq {
		font-size: var(--text-micro);
		fill: var(--color-ink-700);
	}
	.num {
		font-size: var(--text-caption);
		font-weight: 700;
		fill: var(--color-ink-900);
	}
	.leyenda {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1rem;
		list-style: none;
		margin: 0;
		padding: 0;
		font-size: var(--font-body);
		color: var(--color-ink-700);
	}
	.muestra {
		display: inline-block;
		width: 0.75rem;
		height: 0.75rem;
		margin-right: 0.375rem;
	}
</style>
