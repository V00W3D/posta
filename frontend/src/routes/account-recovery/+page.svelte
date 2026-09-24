<script lang="ts">
	/**
	 * @component AccountRecoveryPage
	 * @description Placeholder honesto: la recuperación por email verificado
	 *              está en construcción y todavía no hay endpoint en el backend.
	 *              Plana editorial sobre papel, sin tarjeta flotante.
	 */
	import AuthHeader from '$lib/features/auth/AuthHeader.svelte';
</script>

<svelte:head><title>Recuperar contraseña — Posta</title></svelte:head>

<main class="mx-auto w-full max-w-2xl px-4 py-8">
	<AuthHeader titulo="Recuperar contraseña" margen="mb-6" />
	<p class="max-w-prose text-body text-ink-700">
		La recuperación por email verificado está en construcción: todavía no podemos
		enviarte un enlace ni un código. Volvé a intentarlo más adelante.
	</p>
	<p class="mt-6 text-body"><a href="/login" class="underline hover:text-brand">← Volver al login</a></p>
</main>
