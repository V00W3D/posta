<!-- Interactive poll/quiz block: vote and see live counts. -->
<script lang="ts">
	import { onMount } from 'svelte';
	import { http } from '$lib/nucleo/http';

	type Props = {
		postId: string;
		blockId: string;
		question: string;
		options: string[];
		multiple?: boolean;
		correct?: number;
		/** Encuesta vencida: muestra cierre, no permite votar. */
		closed?: boolean;
	};
	let { postId, blockId, question, options, multiple = false, correct, closed = false }: Props = $props();

	type Results = { conteo: number[]; mias: number[]; total: number };
	let results = $state<Results | null>(null);
	let loading = $state(true);
	let picked = $state<number[]>([]);
	let voting = $state(false);
	let voteError = $state<string | null>(null);

	const load = async (): Promise<void> => {
		try {
			results = await http.get<Results>(`/postas/${postId}/encuesta?block=${encodeURIComponent(blockId)}`, { sinExpulsar: true });
		} catch {
			results = null;
		} finally {
			loading = false;
		}
	};
	onMount(() => void load());

	const voted = $derived((results?.mias.length ?? 0) > 0);
	const pct = (i: number): number => {
		const total = results?.total ?? 0;
		if (total === 0) return 0;
		return Math.round(((results?.conteo[i] ?? 0) / total) * 100);
	};

	/** Single choice (or quiz): vote immediately. Multiple: toggle local set. */
	const choose = async (i: number): Promise<void> => {
		if (voting || voted || closed) return;
		if (multiple) {
			picked = picked.includes(i) ? picked.filter((x) => x !== i) : [...picked, i];
			return;
		}
		voting = true;
		voteError = null;
		try {
			results = await http.put<Results>(`/postas/${postId}/encuesta/voto`, { block: blockId, options: [i] });
		} catch {
			// Vote failed: keep counts as they were.
			voteError = 'No se pudo votar. Reintentá.';
		} finally {
			voting = false;
		}
	};

	const submitMultiple = async (): Promise<void> => {
		if (voting || picked.length === 0) return;
		voting = true;
		voteError = null;
		try {
			results = await http.put<Results>(`/postas/${postId}/encuesta/voto`, { block: blockId, options: picked });
			picked = [];
		} catch {
			// Vote failed: keep selection so it can be retried.
			voteError = 'No se pudo votar. Reintentá.';
		} finally {
			voting = false;
		}
	};

	const quizHit = (i: number): boolean => voted && correct !== undefined && miasIncludes(i) && i === correct;
	const miasIncludes = (i: number): boolean => results?.mias.includes(i) ?? false;
	const quizMiss = (i: number): boolean => voted && correct !== undefined && miasIncludes(i) && i !== correct;
	const quizAnswer = (i: number): boolean => voted && correct !== undefined && i === correct && !miasIncludes(i);
</script>

<div class="poll" data-quiz={correct !== undefined}>
	<p class="poll-q">{question}</p>
	{#if correct !== undefined}
		<p class="poll-mode">Quiz: elegí la respuesta correcta</p>
	{:else if multiple}
		<p class="poll-mode">Elegí todas las que quieras</p>
	{/if}
	{#if loading}
		<p class="poll-hint">Cargando votos…</p>
	{:else}
		<ul class="poll-opts">
			{#each options as label, i}
				<li>
					<button
						type="button"
						class="poll-opt"
						class:mine={miasIncludes(i)}
						class:hit={quizHit(i)}
						class:miss={quizMiss(i)}
						class:answer={quizAnswer(i)}
						class:picked={multiple && picked.includes(i)}
						disabled={(voted && !multiple) || closed}
						onclick={() => void choose(i)}
						aria-pressed={miasIncludes(i) || picked.includes(i)}
					>
						<span class="poll-bar" style={`width:${voted ? pct(i) : 0}%`}></span>
						<span class="poll-label">{label}</span>
						{#if voted}<span class="poll-pct">{pct(i)}%</span>{/if}
					</button>
				</li>
			{/each}
		</ul>
		<div class="poll-foot">
			{#if voteError}<p class="poll-hint" role="alert">{voteError}</p>{/if}
			{#if closed}
				<span class="poll-hint">Encuesta cerrada</span>
			{:else if voted}
				<span class="poll-hint">
					{results?.total} {results?.total === 1 ? 'voto' : 'votos'}
					{#if correct !== undefined}
						{#if (results?.mias ?? []).includes(correct)} · ¡Correcta!{:else} · La correcta era la marcada en verde{/if}
					{/if}
				</span>
			{:else if multiple}
				<button type="button" class="poll-send" disabled={picked.length === 0 || voting} onclick={() => void submitMultiple()}>
					Votar{picked.length > 1 ? ` (${picked.length})` : ''}
				</button>
			{/if}
		</div>
	{/if}
</div>

<style>
	.poll { border: 1px solid var(--color-ink-200); padding: 0.625rem; display: flex; flex-direction: column; gap: 0.375rem; }
	.poll-q { margin: 0; font-weight: 700; font-size: 1rem; }
	.poll-mode { margin: 0; font-size: 0.875rem; opacity: 0.7; }
	.poll-hint { margin: 0; font-size: 0.875rem; opacity: 0.7; }
	.poll-opts { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.375rem; }
	.poll-opt { position: relative; width: 100%; display: flex; align-items: center; gap: 0.5rem; border: 1px solid var(--color-ink-200); background: var(--color-paper); padding: 0.5rem 0.625rem; cursor: pointer; font-size: 1rem; overflow: hidden; }
	.poll-opt:disabled { cursor: default; }
	.poll-opt.mine { border-color: var(--color-ink-900); }
	.poll-opt.picked { border-color: var(--color-ink-900); background: var(--color-ink-100); }
	.poll-opt.hit { border-color: var(--color-success); }
	.poll-opt.miss { border-color: var(--color-danger); }
	.poll-opt.answer { border-color: var(--color-success); border-style: dashed; }
	.poll-bar { position: absolute; inset: 0 auto 0 0; background: var(--color-ink-100); }
	.poll-opt.mine .poll-bar { background: var(--color-brand-soft); }
	.poll-opt.hit .poll-bar { background: var(--color-success-soft); }
	.poll-opt.miss .poll-bar { background: var(--color-danger-soft); }
	.poll-label { position: relative; flex: 1; text-align: left; overflow-wrap: anywhere; }
	.poll-pct { position: relative; font-weight: 700; font-size: 0.875rem; }
	.poll-foot { display: flex; align-items: center; justify-content: space-between; }
	.poll-send { background: var(--color-ink-900); color: var(--color-paper); border: none; padding: 0.5rem 1rem; font-size: 1rem; font-weight: 700; cursor: pointer; }
	.poll-send:disabled { opacity: 0.4; cursor: default; }
</style>
