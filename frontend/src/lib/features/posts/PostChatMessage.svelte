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
	import { safeFormatDate } from '$lib/utils/format';
	import Button from '$lib/design-system/primitives/Button.svelte';

	type Props = {
		m: PostMessage;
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
		onreintentar = () => {}
	}: Props = $props();

	// Propósito: propio → "Vos", ajeno → "La otra persona" (sin username).
	const propio = $derived(session.esAutor(m.author_id));
	const etiqueta = $derived(propio ? 'Vos' : 'La otra persona');
	/** Ventana de edición propia: 15 minutos desde la creación. */
	const puedeEditar = $derived.by(() => {
		if (!propio) return false;
		const t = new Date(m.created_at).getTime();
		return Number.isFinite(t) && Date.now() - t <= 15 * 60 * 1000;
	});
	const indentDepth = $derived(visualDepth(depth));
	/** Relleno interno con tope (12 px por nivel, máx. 48): nunca desborda el contenedor. */
	const indentPx = $derived(Math.min(indentDepth * 12, 48));
</script>

<li
	class="flex w-full min-w-0 items-end gap-2 {propio ? 'justify-end' : 'justify-start'}"
	style={indentPx > 0 ? `padding-left: ${indentPx}px` : undefined}
	data-message-id={m.id}
	data-author={m.author_id}
	data-depth={depth}
>
	{#if !propio}
		<span
			class="flex h-6 w-6 shrink-0 items-center justify-center bg-ink-200 text-caption font-semibold text-ink-700"
			aria-hidden="true"
		>
			{(etiqueta.slice(0, 1) ?? '?').toUpperCase()}
		</span>
	{/if}
	<div
		class="min-w-0 max-w-[80%] shrink border border-ink-200 px-3 py-2 {propio
			? 'bg-brand-soft text-ink-900'
			: 'bg-paper-raised text-ink-900'}"
	>
		<p class="text-caption opacity-70">
			{etiqueta} · {safeFormatDate(m.created_at)}{m.editado ? ' · editado' : ''}{m.pendiente
				? ' · enviando…'
				: ''}{replyTo ? ` · responde a ${replyTo}` : ''}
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
			<p class="mt-0.5 text-body break-words whitespace-pre-wrap">{m.cuerpo}</p>
		{/if}
		{#if m.fallo}
			<div class="mt-1 flex items-center gap-2">
				<span class="text-caption text-danger" role="alert">No se envió</span>
				<button class="text-caption font-semibold underline" onclick={onreintentar}>
					Reintentar
				</button>
			</div>
		{/if}
		<div class="mt-1 flex flex-wrap gap-x-3 gap-y-1">
			<button
				class="min-h-[44px] text-caption underline opacity-70"
				aria-label="Responder a este mensaje"
				onclick={onresponder}
			>
				Responder
			</button>
			{#if childCount > 0}
				<button
					class="min-h-[44px] text-caption font-semibold underline opacity-70"
					aria-expanded={collapsed ? 'false' : 'true'}
					aria-label={collapsed ? `Mostrar ${childCount} respuestas` : 'Ocultar respuestas'}
					onclick={ontoggle}
				>
					{collapsed ? `${childCount} respuestas` : 'Ocultar'}
				</button>
			{/if}
			{#if propio}
				{#if puedeEditar && !editando}
					<button class="text-caption underline opacity-70" onclick={onempezarEdicion}>
						Editar
					</button>
				{/if}
				<button class="text-caption underline opacity-70" onclick={onborrar}>Borrar</button>
			{:else}
				<button
					class="min-h-[44px] text-caption underline opacity-70"
					aria-label="Reportar este mensaje"
					onclick={onreportar}
				>
					Reportar
				</button>
			{/if}
		</div>
	</div>
</li>
