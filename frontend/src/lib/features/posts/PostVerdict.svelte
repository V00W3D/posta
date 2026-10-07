<!-- Barra de veredicto de la IA: el juez opina, la UI muestra (nunca inventa). -->
<script lang="ts">
	import { juicioApi } from '$lib/features/posts/api';

	type Props = {
		postId: string;
		kind: string | null | undefined;
		winner: string | null | undefined;
		percent: number | null | undefined;
		votes: number | null | undefined;
		isMine: boolean;
	};

	let { postId, kind, winner, percent, votes, isMine }: Props = $props();
	let open = $state(false);
	let reasons = $state<string[]>([]);
	let voices = $state<Array<{ username: string; text?: string; emoji?: string; source: string }>>([]);
	let loading = $state(false);

	const visible = $derived(kind != null && kind !== 'silencio');
	const formatPct = (p: number): string => {
		return `${p.toFixed(2)}%`;
	};
	const title = $derived(
		kind === 'veredicto' && winner != null && percent != null
			? `Ganaría ${winner} según el ${formatPct(percent)} de la gente`
			: kind === 'consenso'
				? 'Lo que más se menciona'
				: kind === 'resumen'
					? 'Cómo viene el debate'
					: kind === 'emparejamiento'
						? 'Coincidencias encontradas'
						: 'Juicio de la comunidad'
	);


	const toggle = async (): Promise<void> => {
		open = !open;
		if (!open || loading || reasons.length > 0) return;
		loading = true;
		try {
			const r = isMine ? await juicioApi.voces(postId) : await juicioApi.get(postId);
			reasons = r.reasons;
			if ('voces' in r && Array.isArray(r.voces)) voices = r.voces;
		} catch {
			reasons = [];
		} finally {
			loading = false;
		}
	};
</script>

{#if visible}
	<section class="veredicto" aria-live="polite">
		<button type="button" class="veredicto-boton" onclick={toggle} aria-expanded={open}>
			<span class="veredicto-titulo"><span class="veredicto-ia">IA</span> {title}</span>
			{#if votes != null && votes > 0}
				<span class="veredicto-votos">{votes} {votes === 1 ? 'voz' : 'voces'}</span>
			{/if}
		</button>
		{#if open}
			<div class="veredicto-detalle">
				{#if loading}
					<p class="veredicto-cargando">Leyendo el juicio…</p>
				{:else if reasons.length === 0 && voices.length === 0}
					<p class="veredicto-vacio">El juez todavía no dejó motivos.</p>
				{:else}
					{#each reasons as reason}
						<p class="veredicto-motivo">{reason}</p>
					{/each}
					{#if voices.length > 0}
						<ul class="veredicto-voces">
							{#each voices as voice}
								<li>
									<strong>@{voice.username}</strong>
									{#if voice.text} — {voice.text.slice(0, 140)}{/if}
									{#if voice.emoji} {voice.emoji}{/if}
								</li>
							{/each}
						</ul>
					{/if}
				{/if}
			</div>
		{/if}
	</section>
{/if}

<style>
	.veredicto {
		border-top: 1px solid var(--color-line);
		padding: 0.5rem 1rem;
	}
	.veredicto-boton {
		display: flex;
		width: 100%;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.75rem;
		background: none;
		border: 0;
		padding: 0;
		cursor: pointer;
		text-align: left;
	}
	.veredicto-titulo {
		font-size: 0.875rem;
		font-weight: 600;
	}
	.veredicto-ia {
		font-size: 0.75rem;
		font-weight: 700;
		color: var(--color-brand);
		border: 1px solid var(--color-brand);
		padding: 0 0.25rem;
		margin-right: 0.375rem;
	}
	.veredicto-votos {
		font-size: 0.75rem;
		color: var(--color-ink-soft);
		white-space: nowrap;
	}
	.veredicto-detalle {
		margin-top: 0.5rem;
		display: flex;
		flex-direction: column;
		gap: 0.375rem;
	}
	.veredicto-motivo,
	.veredicto-cargando,
	.veredicto-vacio {
		font-size: 0.8125rem;
		margin: 0;
	}
	.veredicto-voces {
		margin: 0.25rem 0 0;
		padding: 0;
		list-style: none;
		font-size: 0.8125rem;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}
</style>
