<script lang="ts">
	/**
	 * @component PasswordField
	 * @description Campo de contraseña sobre Field con ojo mostrar/ocultar.
	 *              El estado del toggle vive acá (mostrar) para no duplicarlo
	 *              en login/register. Acepta atributos HTML de input vía rest.
	 *
	 * @prop {string} value - Valor bindeado.
	 * @prop {string} [label] - Texto del label visible.
	 * @prop {string} [error] - Mensaje de error.
	 * @prop {string} [autocomplete] - Hint de autocompletado.
	 */
	import type { HTMLInputAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';
	import Field from '$lib/design-system/primitives/Field.svelte';
	import { Eye, EyeOff } from '@lucide/svelte';

	interface Props extends HTMLInputAttributes {
		value: string;
		label?: string;
		error?: string;
		/** Aviso inline junto al ojo (ej.: Bloq Mayús). */
		aviso?: Snippet;
	}

	let {
		value = $bindable(''),
		label = 'Contraseña',
		error,
		required = false,
		autocomplete = 'current-password',
		aviso,
		...rest
	}: Props = $props();

	// Propósito: alterna type password/text; si falla queda en password.
	// Estado local: mostrar decide el type y qué ícono (Eye/EyeOff) se ve.
	let mostrar = $state(false);
</script>

<Field {label} {error} required={required ?? false}>
	{#snippet children(id)}
		<div class="relative">
			<input
				{id}
				type={mostrar ? 'text' : 'password'}
				bind:value
				{required}
				{autocomplete}
				class="field-control pr-10 placeholder:text-ink-600/50 {error ? 'field-control-error' : ''}"
				{...rest}
			/>
			<div class="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1.5">
				{#if aviso}
					{@render aviso()}
				{/if}
				<button
					type="button"
					class="cursor-pointer text-ink-600 hover:text-ink-900"
					onclick={() => (mostrar = !mostrar)}
					aria-label={mostrar ? 'Ocultar contraseña' : 'Mostrar contraseña'}
					aria-pressed={mostrar}
				>
					{#if mostrar}
						<EyeOff size={16} strokeWidth={1.75} />
					{:else}
						<Eye size={16} strokeWidth={1.75} />
					{/if}
				</button>
			</div>
		</div>
	{/snippet}
</Field>
