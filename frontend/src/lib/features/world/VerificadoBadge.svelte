<!-- TYPE: Functional
ROLE: Insignia de cuenta verificada en perfiles y tarjetas
RESPONSIBILITY: Mostrar badge-check solo si el perfil está verificado
MAIN OPERATION: VerificadoBadge (badge accesible con title)
-->
<script lang="ts">
	/**
	 * @component VerificadoBadge
	 * @description Tilde de cuenta verificada (email o teléfono). No inventa
	 *              estado: solo se muestra si `mostrar` es true.
	 * @prop {boolean} [mostrar] - Si el perfil tiene algún dato verificado.
	 */
	import { BadgeCheck } from '@lucide/svelte';

	interface Props {
		mostrar?: boolean;
		texto?: string;
	}

	let { mostrar = false, texto = 'Cuenta verificada' }: Props = $props();
</script>

{#if mostrar}
	<span
		class="inline-flex shrink-0 items-center text-success"
		title={texto}
		role="img"
		aria-label={texto}
	>
		<BadgeCheck size={16} strokeWidth={1.75} aria-hidden="true" />
	</span>
{/if}
