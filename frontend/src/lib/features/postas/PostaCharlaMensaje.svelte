<!--
TYPE: Functional
ROLE: Burbuja de un mensaje de la charla
RESPONSIBILITY: Mensaje propio/ajeno con editar, borrar y reportar
MAIN OPERATION: Renderiza la burbuja; edita/borra vía callbacks
-->
<script lang="ts">
	/**
	 * @component PostaCharlaMensaje
	 * @description Una burbuja del feed: propio a la derecha (tinta plena),
	 *              ajeno a la izquierda. Editar (ventana 15 min), borrar y
	 *              reportar salen por callbacks al padre.
	 */
	import { session } from '$lib/stores/session.svelte';
	import { MENSAJE_LIMITS, type PostaMensaje } from '$lib/domain/posta';
	import { formatoFechaSeguro } from '$lib/utils/format';
	import Button from '$lib/design-system/primitives/Button.svelte';

	interface Props {
		m: PostaMensaje;
		editando: boolean;
		edicionTexto: string;
		onempezarEdicion: () => void;
		onedicionTexto: (v: string) => void;
		onguardarEdicion: () => void;
		onborrar: () => void;
		onreportar: () => void;
		onreintentar?: () => void;
	}

	let {
		m,
		editando,
		edicionTexto,
		onempezarEdicion,
		onedicionTexto,
		onguardarEdicion,
		onborrar,
		onreportar,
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
</script>

<li class="flex items-end gap-2 {propio ? 'justify-end' : 'justify-start'}">
	{#if !propio}
		<span
			class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink-200 text-caption font-semibold text-ink-700"
			aria-hidden="true"
		>
			{(etiqueta.slice(0, 1) ?? '?').toUpperCase()}
		</span>
	{/if}
	<div
		class="max-w-[80%] border border-ink-200 px-3 py-2 {propio
			? 'bg-brand-soft text-ink-900'
			: 'bg-paper-raised text-ink-900'}"
		style="border-radius: var(--radius-xs);"
	>
		<p class="text-caption opacity-70">
			{etiqueta} · {formatoFechaSeguro(m.created_at)}{m.editado ? ' · editado' : ''}{m.pendiente
				? ' · enviando…'
				: ''}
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
					value={edicionTexto}
					oninput={(e) => onedicionTexto((e.currentTarget as HTMLInputElement).value)}
					maxlength={MENSAJE_LIMITS.cuerpo.max}
					aria-label="Editar mensaje"
				/>
				<Button variant="brand" size="sm" onclick={onguardarEdicion}>Guardar</Button>
			</form>
		{:else}
			<p class="mt-0.5 text-body whitespace-pre-wrap">{m.cuerpo}</p>
		{/if}
		{#if m.fallo}
			<div class="mt-1 flex items-center gap-2">
				<span class="text-caption text-danger" role="alert">No se envió</span>
				<button class="text-caption font-semibold underline" onclick={onreintentar}>
					Reintentar
				</button>
			</div>
		{/if}
		{#if propio}
			<div class="mt-1 flex gap-2">
				{#if puedeEditar && !editando}
					<button class="text-caption underline opacity-70" onclick={onempezarEdicion}>
						Editar
					</button>
				{/if}
				<button class="text-caption underline opacity-70" onclick={onborrar}>Borrar</button>
			</div>
		{:else}
			<div class="mt-1 flex gap-2">
				<button
					class="min-h-[44px] text-caption underline opacity-70"
					aria-label="Reportar este mensaje"
					onclick={onreportar}
				>
					Reportar
				</button>
			</div>
		{/if}
	</div>
</li>
