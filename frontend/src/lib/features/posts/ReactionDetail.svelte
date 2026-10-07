<!--
TYPE: Functional
ROLE: Modal de detalle de reacciones (quién y cuándo por emoji).
RESPONSIBILITY: Cargar reactors (prop o API), puerta autor/admin con aviso honesto.
MAIN OPERATION: open() abre y carga; el padre la monta una vez y la abre vía bind:this.
-->
<script lang="ts">
	/**
	 * @component ReactionDetail
	 * @description Modal «Reacciones»: agrupa por emoji con usuario y
	 *              fecha dd/mm/yyyy - hh:mm:ss.ms. Si el visor no es autor
	 *              ni admin, muestra conteos + aviso de privacidad.
	 */
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import { reactionsApi } from '$lib/features/posts/api';
	import { session } from '$lib/stores/session.svelte';

	type ReactorRow = { username: string; created_at: string };

	type Props = {
		postId?: string | null;
		loadDetail?: ((id: string) => Promise<{ reactors?: Record<string, ReactorRow[]> | null }>) | null;
		reactors?: Record<string, ReactorRow[]> | null;
		counts?: Record<string, number>;
	};

	let { postId = null, loadDetail = null, reactors = null, counts = {} }: Props = $props();

	let detailOpen = $state(false);
	let detail = $state<Record<string, ReactorRow[]> | null>(null);
	let privateDetail = $state(false);
	const emojisConteo = $derived(Object.entries(counts).filter(([, c]) => (c ?? 0) > 0));
	const fmtDate = (iso: string): string => {
		const f = new Date(iso);
		if (Number.isNaN(f.getTime())) return iso;
		const p = (x: number, n = 2): string => String(x).padStart(n, '0');
		return `${p(f.getDate())}/${p(f.getMonth() + 1)}/${f.getFullYear()} - ${p(f.getHours())}:${p(f.getMinutes())}:${p(f.getSeconds())}.${String(f.getMilliseconds()).padStart(3, '0')}`;
	};
	const openDetail = async (): Promise<void> => {
		detailOpen = true;
		privateDetail = false;
		if (reactors) {
			detail = reactors;
			return;
		}
		detail = null;
		if (!postId) return;
		try {
			const r = loadDetail ? await loadDetail(postId) : await reactionsApi.reactors(postId);
			detail = r.reactors ?? null;
		} catch {
			privateDetail = true;
		}
	};

	/** Abre el modal y carga el detalle. */
	export const open = (): void => {
		void openDetail();
	};
</script>

<Modal bind:open={detailOpen} title="Reacciones">
	{#if detail}
		<ul class="detail-list">
			{#each Object.entries(detail) as [emoji, filas] (emoji)}
				<li class="detail-group">
					<p class="detail-head"><span aria-hidden="true">{emoji}</span> {filas.length} {filas.length === 1 ? 'reacción' : 'reacciones'}</p>
					<ul>
						{#each filas as f}
							{@const esMia = f.username !== '' && f.username === session.getUsername()}
							<li class="detail-row {esMia ? 'es-mia' : ''}">
								{#if esMia}
									<span class="detail-who yo">Tú</span>
								{:else if f.username}
									<span class="detail-who">@{f.username}</span>
								{:else}
									<span class="detail-who anon">cuenta privada</span>
								{/if}
								<span class="detail-date">{fmtDate(f.created_at)}</span>
							</li>
						{/each}
					</ul>
				</li>
			{/each}
		</ul>
	{:else if privateDetail}
		<ul class="detail-list">
			{#each emojisConteo as [emoji, c] (emoji)}
				<li class="detail-group">
					<p class="detail-head"><span aria-hidden="true">{emoji}</span> {c ?? 0} {(c ?? 0) === 1 ? 'reacción' : 'reacciones'}</p>
					<p class="detail-who anon">Solo el autor ve quién reaccionó.</p>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="text-body text-ink-600">Cargando…</p>
	{/if}
</Modal>

<style>
	.detail-list {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}
	.detail-head {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		font-size: var(--font-body);
		font-weight: 600;
		color: var(--color-ink-900);
	}
	.detail-row {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.25rem 0.75rem;
		padding: 0.3rem 0;
		border-top: 1px solid var(--color-ink-200);
		font-size: var(--font-caption);
	}
	.detail-date {
		font-variant-numeric: tabular-nums;
		color: var(--color-ink-700);
	}
	.detail-who {
		font-weight: 600;
		color: var(--color-ink-900);
	}
	.detail-row.es-mia {
		background: var(--color-ink-100);
		margin: 0 -0.5rem;
		padding-left: 0.5rem;
		padding-right: 0.5rem;
	}
	.detail-who.yo {
		color: var(--color-brand);
	}
	.detail-who.anon {
		font-weight: 400;
		font-style: italic;
		color: var(--color-ink-600);
	}
</style>
