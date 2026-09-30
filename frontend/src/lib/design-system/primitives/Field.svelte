<script lang="ts">
	/**
	 * @component Field
	 * @description Bloque label + control + error compartido por todos
	 *              los primitives. El id sale de `$props.id()` (único por
	 *              instancia), así el label siempre queda asociado al control
	 *              — clickear el label enfoca, y la accesibilidad es correcta.
	 *
	 * @prop {string} [label] - Texto del label (versalitas).
	 * @prop {string} [error] - Error bajo el control.
	 * @prop {boolean} [required=false] - Muestra el asterisco.
	 * @prop {Snippet<[string]>} children - Control, recibe el `id`.
	 */

	import type { Snippet } from 'svelte';

	interface Props {
		/** Texto del label visible. */
		label?: string;
		/** Mensaje de error bajo el control (concreto, con icono !). */
		error?: string;
		/** Ayuda debajo del campo (caption, ink-600). */
		ayuda?: string;
		/** Muestra el asterisco de requerido. */
		required?: boolean;
		/** Máximo de caracteres: muestra contador a la derecha desde el 80 %. */
		max?: number;
		/** Largo actual (para el contador). */
		largo?: number;
		/** Control del campo; recibe el id único. */
		children: Snippet<[string]>;
	}

	const id: string = $props.id();
	let { label, error, ayuda, required = false, max, largo = 0, children }: Props = $props();
	const mostrarContador = $derived(max !== undefined && largo / max >= 0.8);
</script>

{#if label}
	<label for={id} class="mb-1.5 block">
		<span class="text-body font-semibold">{label}</span>
		{#if required}
			<span class="text-danger">*</span>
		{/if}
	</label>
{/if}

{@render children(id)}

<div class="mt-1 flex items-start justify-between gap-2">
	<div>
		{#if error}
			<p class="flex items-center gap-1 text-caption text-danger" role="alert">
				<span
					aria-hidden="true"
					class="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-danger text-[10px] font-bold text-white"
				>
					!
				</span>
				{error}
			</p>
		{:else if ayuda}
			<p class="text-caption text-ink-600">{ayuda}</p>
		{/if}
	</div>
	{#if mostrarContador && max !== undefined}
		<p class="shrink-0 text-caption text-ink-600 tabular-nums" aria-label="{largo} de {max} caracteres">
			{largo}/{max}
		</p>
	{/if}
</div>
