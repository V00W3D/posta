<script lang="ts">
	/**
	 * @component AccountRecoveryPage
	 * @description Placeholder honesto: la recuperación por email verificado
	 *              está en construcción y todavía no hay endpoint en el backend.
	 */
	import AuthCard from '$lib/features/auth/AuthCard.svelte';
	import { KeyRound } from '@lucide/svelte';
</script>

<svelte:head><title>Recuperar contraseña — Posta</title></svelte:head>

<AuthCard
	titulo="Recuperar contraseña"
	bajada="La recuperación por email verificado está en construcción: todavía no podemos enviarte un enlace ni un código. Volvé a intentarlo más adelante."
	icono={KeyRound}
>
	<p class="text-center text-body"><a href="/login" class="underline hover:text-brand">← Volver al login</a></p>
</AuthCard>
