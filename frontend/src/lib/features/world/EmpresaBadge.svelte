<!-- TYPE: Functional
ROLE: Insignia de cuenta empresa junto al username
RESPONSIBILITY: Mostrar badge-check solo si tipo_cuenta es empresa
MAIN OPERATION: EmpresaBadge (badge accesible con title)
-->
<script lang="ts">
	/**
	 * @component EmpresaBadge
	 * @description Insignia discreta de cuenta empresa (negocios/clubes).
	 *              No renderiza nada si el tipo no es empresa.
	 * @prop {string | null} [tipo] - Tipo de cuenta del autor o perfil.
	 */
	import { BadgeCheck } from '@lucide/svelte';

	interface Props {
		tipo?: string | null;
	}

	let { tipo }: Props = $props();
</script>

{#if tipo === 'empresa'}
	<span
		class="inline-flex shrink-0 items-center text-brand"
		title="Cuenta empresa"
		role="img"
		aria-label="Cuenta empresa"
	>
		<BadgeCheck size={16} strokeWidth={1.75} aria-hidden="true" />
	</span>
{/if}
