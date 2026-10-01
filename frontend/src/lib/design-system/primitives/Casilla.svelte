/**
 * @component Casilla
 * @description Casilla de tildado (checkbox) sobre Field: label clickeable,
 *   ayuda y error asociados. La card la llama «casilla».
 *
 * @prop {boolean} checked - Estado bindeable.
 * @prop {string} [label] - Texto visible junto a la casilla.
 * @prop {string} [error] - Mensaje de error.
 * @prop {string} [ayuda] - Ayuda debajo.
 */
import Field from '$lib/design-system/primitives/Field.svelte';

interface Props {
	checked: boolean;
	label?: string;
	error?: string;
	ayuda?: string;
	required?: boolean;
	disabled?: boolean;
}

let { checked = $bindable(false), label, error, ayuda, required = false, disabled = false }: Props =
	$props();
</script>

<Field {label} {error} {ayuda} {required}>
	{#snippet children(id)}
		<input id={id} type="checkbox" bind:checked {required} {disabled} class="h-5 w-5 accent-brand" />
	{/snippet}
</Field>
