<script lang="ts">
	/**
	 * @component Field
	 * @description Bloque label + control + error/hint compartido por todos
	 *              los primitives. El id sale de `$props.id()` (único por
	 *              instancia), así el label siempre queda asociado al control
	 *              — clickear el label enfoca, y la accesibilidad es correcta.
	 *
	 * @prop {string} [label] - Texto del label (versalitas).
	 * @prop {string} [hint] - Ayuda bajo el control (si no hay error).
	 * @prop {string} [error] - Error bajo el control (reemplaza al hint).
	 * @prop {boolean} [required=false] - Muestra el asterisco.
	 * @prop {Snippet<[string]>} children - Control, recibe el `id`.
	 */

	import type { Snippet } from 'svelte';

	interface Props {
		/** Texto del label visible. */
		label?: string;
		/** Ayuda bajo el control (solo si no hay error). */
		hint?: string;
		/** Mensaje de error bajo el control. */
		error?: string;
		/** Muestra el asterisco de requerido. */
		required?: boolean;
		/** Control del campo; recibe el id único. */
		children: Snippet<[string]>;
	}

	const id: string = $props.id();
	let { label, hint, error, required = false, children }: Props = $props();
</script>

{#if label}
	<label for={id} class="mb-1.5 block">
		<span class="type-kicker">{label}</span>
		{#if required}
			<span class="text-danger">*</span>
		{/if}
	</label>
{/if}

{@render children(id)}

{#if error}
	<p class="mt-1 text-caption text-danger">{error}</p>
{:else if hint}
	<p class="mt-1 text-caption text-ink-600">{hint}</p>
{/if}
