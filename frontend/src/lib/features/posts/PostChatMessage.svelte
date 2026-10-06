<!--
TYPE: Functional
ROLE: Burbuja de un mensaje de la charla
RESPONSIBILITY: Mensaje propio/ajeno con responder en hilo, editar, borrar y reportar
MAIN OPERATION: Renderiza la burbuja con sangría con tope; edita/borra/responde vía callbacks
-->
<script lang="ts">
	/**
	 * @component PostChatMessage
	 * @description Una burbuja del feed: propio a la derecha (tinta plena),
	 * ajeno a la izquierda. "Responder" abre la respuesta inline en el padre;
	 * la sangría se topa en 6 niveles (el hilo lógico sigue sin límite visual).
	 */
	import { session } from '$lib/stores/session.svelte';
	import { MESSAGE_LIMITS, type PostMessage } from '$lib/domain/post';
	import { visualDepth } from '$lib/features/posts/thread';
	import { cardDate } from '$lib/utils/format';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import ReactionBar from '$lib/features/posts/ReactionBar.svelte';
	import { messageApi } from '$lib/features/posts/api';
	import { toast } from '$lib/stores/toast.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';

	type Props = {
		m: PostMessage;
		children?: import('svelte').Snippet;
		editando: boolean;
		editText: string;
		/** Profundidad lógica del hilo (la sangría se topa sola). */
		depth?: number;
		/** Nombre del destinatario cuando se responde (p.ej. "Vos"). */
		replyTo?: string | null;
		/** Hijos directos collapseds y cuántos son ("N respuestas"). */
		collapsed?: boolean;
		childCount?: number;
		onempezarEdicion: () => void;
		onedicionTexto: (v: string) => void;
		onguardarEdicion: () => void;
		onborrar: () => void;
		onreportar: () => void;
		onresponder?: () => void;
		ontoggle?: () => void;
		onreintentar?: () => void;
		conHijas?: boolean;
	};

	let {
		m,
		editando,
		editText,
		depth = 0,
		replyTo = null,
		collapsed = false,
		childCount = 0,
		onempezarEdicion,
		onedicionTexto,
		onguardarEdicion,
		onborrar,
		onreportar,
		onresponder = () => {},
		ontoggle = () => {},
		onreintentar = () => {},
		children,
		conHijas = false
	}: Props = $props();

	// Propósito: propio → "Vos", ajeno → "La otra persona" (sin username).
	const propio = $derived(session.esAutor(m.author_id));
	const etiqueta = $derived(propio ? 'Vos' : `@${m.author_username || '¿?'}`);
	const inicial = $derived(propio ? 'V' : (m.author_username?.slice(0, 1) ?? '?').toUpperCase());
	let rCounts = $state<Record<string, number>>({});
	let rMine = $state<string[]>([]);
	const rTotal = $derived(Object.values(rCounts).reduce((a, b) => a + (b ?? 0), 0));
	const cargarR = async (): Promise<void> => {
		try {
			const r = await messageApi.contar(m.id);
			rCounts = r.counts;
			rMine = r.my_reactions;
		} catch {
			/* sin conteos: la fila no se dibuja */
		}
	};
	const toggleR = async (emoji: string): Promise<void> => {
		if (!session.getAutenticado()) {
			toast.show('error', 'Tenés que entrar para reaccionar');
			return;
		}
		try {
			if (rMine.includes(emoji)) await messageApi.sacar(m.id, emoji);
			else await messageApi.reaccionar(m.id, emoji);
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : 'No se pudo reaccionar');
			return;
		}
		await cargarR();
	};
	$effect(() => {
		void m.id;
		void cargarR();
	});
	/** Ventana de edición propia: 15 minutos desde la creación. */
	const puedeEditar = $derived.by(() => {
		if (!propio) return false;
		const t = new Date(m.created_at).getTime();
		return Number.isFinite(t) && Date.now() - t <= 15 * 60 * 1000;
	});
	const indentDepth = $derived(visualDepth(depth));
	/** Relleno interno con tope (12 px por nivel, máx. 48): nunca desborda el contenedor. */
	const indentPx = $derived(Math.min(indentDepth * 12, 48));
	const ES_IMAGEN = /\.(jpe?g|png|webp|gif)(\?.*)?$/i;
	const partes = $derived(
		m.cuerpo.split('\n').map((l) => {
			const s = l.trim();
			return ES_IMAGEN.test(s) && s.startsWith('http') ? { tipo: 'img' as const, src: s } : { tipo: 'txt' as const, src: '' };
		})
	);
	const lineasTexto = $derived(m.cuerpo.split('\n').filter((l) => !(l.trim().startsWith('http') && ES_IMAGEN.test(l.trim()))).join('\n'));
</script>

<li
	class="group w-fit min-w-0 max-w-full"
	data-message-id={m.id}
	data-author={m.author_id}
	data-depth={depth}
>
	<div class="fila">
		<div class="col-avatar flex w-6 shrink-0 flex-col items-center">
			<span
				class="mt-0.5 flex h-6 w-6 items-center justify-center bg-ink-200 text-caption font-semibold text-ink-700"
				aria-hidden="true"
			>
				{inicial}
			</span>
			{#if conHijas}
				<span class="cola" aria-hidden="true"></span>
			{/if}
		</div>
	<div class="fit">
	<div
		class="min-w-0 w-fit border border-ink-200 px-2.5 py-1.5 {propio
			? 'border-transparent bg-ink-100 text-ink-900'
			: 'bg-paper text-ink-900'}"
	>
		<p class="flex flex-wrap items-baseline gap-x-2 text-caption">
			<span class="font-semibold text-ink-900">{etiqueta}</span>
			<span class="text-ink-600">{cardDate(m.created_at)}{m.editado ? ' · editado' : ''}{m.pendiente ? ' · enviando…' : ''}</span>
			{#if replyTo}<span class="text-ink-600">responde a {replyTo}</span>{/if}
		</p>
		{#if editando}
			<form
				class="mt-1 flex gap-2"
				onsubmit={(e) => {
					e.preventDefault();
					onguardarEdicion();
				}}
			>
				<input
					class="min-w-0 flex-1 border border-ink-200 bg-paper px-2 py-1 text-body text-ink-900"
					value={editText}
					oninput={(e) => onedicionTexto((e.currentTarget as HTMLInputElement).value)}
					maxlength={MESSAGE_LIMITS.cuerpo.max}
					aria-label="Editar mensaje"
				/>
				<Button variant="brand" size="sm" onclick={onguardarEdicion}>Guardar</Button>
			</form>
		{:else}
			{#if lineasTexto.trim()}
				<p class="mt-0.5 text-body break-words whitespace-pre-wrap">{lineasTexto}</p>
			{/if}
			{#each partes.filter((x) => x.tipo === 'img') as img}
				<img src={img.src} alt="Imagen adjunta al mensaje" class="mt-1 max-h-48 w-auto border border-ink-200" loading="lazy" />
			{/each}
		{/if}
		{#if m.fallo}
			<div class="mt-1 flex items-center gap-2">
				<span class="text-caption text-danger" role="alert">No se envió</span>
				<button class="text-caption font-semibold underline" onclick={onreintentar}>
					Reintentar
				</button>
			</div>
		{/if}
	</div>
	{#if rTotal > 0 || session.getAutenticado()}
		<div class="reacciones-msg">
			<ReactionBar
				postId={m.id}
				cargarDetalle={(id) => messageApi.reacciones(id)}
				counts={rCounts}
				myReacts={rMine}
				onToggle={(emoji) => void toggleR(emoji)}
			/>
		</div>
	{/if}
	<div class="acciones">
			<button
				type="button"
				class="accion"
				aria-label="Responder a este mensaje"
				onclick={onresponder}
			>
				<Icon name="Reply" tamano={16} decorativo />
			</button>
			{#if childCount > 0}
				<button
					type="button"
					class="accion ancha"
					aria-expanded={collapsed ? 'false' : 'true'}
					aria-label={collapsed ? `Mostrar ${childCount} respuestas` : 'Ocultar respuestas'}
					onclick={ontoggle}
				>
					<Icon name={collapsed ? 'ChevronDown' : 'ChevronUp'} tamano={16} decorativo />
					<span class="conteo">{childCount === 1 ? '1 respuesta' : `${childCount} respuestas`}</span>
				</button>
			{/if}
			{#if propio}
				{#if puedeEditar && !editando}
					<button type="button" class="accion" aria-label="Editar este mensaje" onclick={onempezarEdicion}>
						<Icon name="Pencil" tamano={16} decorativo />
					</button>
				{/if}
				<button type="button" class="accion" aria-label="Borrar este mensaje" onclick={onborrar}>
					<Icon name="Trash" tamano={16} decorativo />
				</button>
			{:else}
				<button
					type="button"
					class="accion"
					aria-label="Reportar este mensaje"
					onclick={onreportar}
				>
					<Icon name="Flag" tamano={16} decorativo />
				</button>
			{/if}
	</div>
	</div>
	<div class="hijas">{@render children?.()}</div>
	</div>
</li>

<style>
	.accion {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 28px;
		min-height: 28px;
		color: var(--color-ink-600);
	}
	.accion:hover {
		color: var(--color-ink-900);
	}
	.accion.ancha {
		gap: 0.25rem;
		padding: 0 0.4rem;
		font-size: var(--font-caption);
		color: var(--color-ink-700);
	}
	/* Cola del avatar: la línea nace del avatar y baja hasta el hilo */
	.cola {
		position: relative;
		flex: 1 1 auto;
		width: 100%;
	}
	.cola::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		bottom: -0.25rem;
		width: 2px;
		transform: translateX(-50%);
		border-radius: 2px;
		background: var(--color-ink-200);
	}
	.fila {
		display: inline-grid;
		grid-template-columns: 26px minmax(0, 1fr);
		column-gap: 0.5rem;
		min-width: 0;
		max-width: 100%;
	}
	.col-avatar {
		grid-column: 1;
		grid-row: 1;
	}
	.fit {
		display: flex;
		flex-direction: column;
		width: fit-content;
		max-width: 100%;
		min-width: 0;
	}
	.reacciones-msg {
		margin-top: 0.125rem;
	}
	.fit > .acciones {
		align-self: end;
	}
	.hijas {
		grid-column: 2;
		min-width: 0;
	}
	.acciones {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 0.125rem;
		margin-top: 0.125rem;
		width: fit-content;
		justify-self: end;
		opacity: 0;
		transition: opacity 120ms ease-out;
	}
	.group:hover:not(:has(.group:hover)) .acciones,
	.acciones:focus-within {
		opacity: 1;
	}
	@media (hover: none) {
		.acciones {
			opacity: 1;
		}
		.accion {
			min-width: 44px;
			min-height: 44px;
		}
	}
</style>
