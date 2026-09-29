<script lang="ts">
	/**
	 * @component CuentaPage
	 * @description Ajustes mínimos de la cuenta (AUTH-11): cambiar clave, email y
	 *              teléfono. Sin PERF-05: tres formularios simples con toasts.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { cuentaApi } from '$lib/features/auth/api';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Field from '$lib/design-system/primitives/Field.svelte';

	let actual = $state('');
	let nueva = $state('');
	let emailNuevo = $state('');
	let emailClave = $state('');
	let codigo = $state('');
	let pasoEmail = $state<'pedir' | 'confirmar'>('pedir');
	let telefono = $state('');
	let enviando = $state<string | null>(null);

	async function cambiarClave() {
		enviando = 'clave';
		try {
			await cuentaApi.cambiarClave(actual, nueva);
			toast.show('success', 'Clave cambiada');
			actual = '';
			nueva = '';
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : 'No se pudo cambiar la clave');
		} finally {
			enviando = null;
		}
	}

	async function pedirEmail() {
		enviando = 'email';
		try {
			await cuentaApi.pedirEmail(emailClave, emailNuevo);
			pasoEmail = 'confirmar';
			toast.show('success', 'Te enviamos un código al email nuevo');
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : 'No se pudo pedir el cambio');
		} finally {
			enviando = null;
		}
	}

	async function confirmarEmail() {
		enviando = 'email2';
		try {
			await cuentaApi.confirmarEmail(codigo);
			toast.show('success', 'Email cambiado');
			pasoEmail = 'pedir';
			emailNuevo = '';
			emailClave = '';
			codigo = '';
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : 'Código inválido');
		} finally {
			enviando = null;
		}
	}

	async function cambiarTelefono() {
		enviando = 'tel';
		try {
			await cuentaApi.cambiarTelefono(telefono);
			toast.show('success', 'Teléfono cambiado');
			telefono = '';
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : 'No se pudo cambiar el teléfono');
		} finally {
			enviando = null;
		}
	}

	onMount(() => {
		if (session.listo && !session.autenticado) void goto('/login?redirect=/cuenta');
	});
</script>

<svelte:head><title>Mi cuenta — Posta</title></svelte:head>

<main class="mx-auto w-full max-w-xl px-3 py-4">
	<h1 class="font-display text-xl font-bold text-ink-900">Mi cuenta</h1>

	<section class="mt-4 rounded-md border border-ink-300 bg-paper-raised p-4">
		<h2 class="font-bold text-ink-900">Cambiar clave</h2>
		<div class="mt-2 flex flex-col gap-2">
			<Field label="Clave actual"><input type="password" bind:value={actual} autocomplete="current-password" /></Field>
			<Field label="Clave nueva"><input type="password" bind:value={nueva} autocomplete="new-password" /></Field>
			<Button variant="brand" loading={enviando === 'clave'} onclick={() => void cambiarClave()}>Cambiar clave</Button>
		</div>
	</section>

	<section class="mt-4 rounded-md border border-ink-300 bg-paper-raised p-4">
		<h2 class="font-bold text-ink-900">Cambiar email</h2>
		{#if pasoEmail === 'pedir'}
			<div class="mt-2 flex flex-col gap-2">
				<Field label="Email nuevo"><input type="email" bind:value={emailNuevo} autocomplete="email" /></Field>
				<Field label="Clave actual"><input type="password" bind:value={emailClave} autocomplete="current-password" /></Field>
				<Button variant="brand" loading={enviando === 'email'} onclick={() => void pedirEmail()}>Enviar código</Button>
			</div>
		{:else}
			<div class="mt-2 flex flex-col gap-2">
				<Field label="Código de 6 dígitos"><input bind:value={codigo} inputmode="numeric" maxlength="6" /></Field>
				<Button variant="brand" loading={enviando === 'email2'} onclick={() => void confirmarEmail()}>Confirmar</Button>
			</div>
		{/if}
	</section>

	<section class="mt-4 rounded-md border border-ink-300 bg-paper-raised p-4">
		<h2 class="font-bold text-ink-900">Cambiar teléfono</h2>
		<div class="mt-2 flex flex-col gap-2">
			<Field label="Teléfono nuevo"><input type="tel" bind:value={telefono} autocomplete="tel" /></Field>
			<Button variant="brand" loading={enviando === 'tel'} onclick={() => void cambiarTelefono()}>Cambiar teléfono</Button>
		</div>
	</section>
</main>
