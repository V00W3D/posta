<script lang="ts">
	import { caida } from '$lib/voz/messages';
	/**
	 * @component CuentaPage
	 * @description Ajustes mínimos de la cuenta (AUTH-11 + AUTH-12): cambiar clave, email,
	 *              teléfono y baja voluntaria con restauración de 30 días. Sin PERF-05.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { cuentaApi } from '$lib/features/auth/api';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Field from '$lib/design-system/primitives/Field.svelte';
	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';
	import { bajaConfirmada } from '$lib/features/settings/seguridad';
	import { puedeDarDeBaja } from '$lib/features/settings/datos';

	let actual = $state('');
	let nueva = $state('');
	let emailNuevo = $state('');
	let emailClave = $state('');
	let codigo = $state('');
	let pasoEmail = $state<'pedir' | 'confirmar'>('pedir');
	let telefono = $state('');
	let telefonoClave = $state('');
	let codigoTel = $state('');
	let pasoTel = $state<'pedir' | 'confirmar'>('pedir');
	let claveBaja = $state('');
	let textoBaja = $state('');
	let enviando = $state<string | null>(null);

	const cambiarClave = async () => {
		enviando = 'clave';
		try {
			await cuentaApi.cambiarClave(actual, nueva);
			toast.show('success', 'Clave cambiada');
			actual = '';
			nueva = '';
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : caida('cambiar la clave'));
		} finally {
			enviando = null;
		}
	}

	const pedirEmail = async () => {
		enviando = 'email';
		try {
			await cuentaApi.pedirEmail(emailClave, emailNuevo);
			pasoEmail = 'confirmar';
			toast.show('success', 'Te enviamos un código al email nuevo');
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : caida('pedir el cambio'));
		} finally {
			enviando = null;
		}
	}

	const confirmarEmail = async () => {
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

	const pedirTelefono = async () => {
		enviando = 'tel';
		try {
			await cuentaApi.pedirTelefono(telefonoClave, telefono);
			pasoTel = 'confirmar';
			toast.show('success', 'Te enviamos un código al número nuevo');
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : caida('cambiar el teléfono'));
		} finally {
			enviando = null;
		}
	}

	const confirmarTelefono = async () => {
		enviando = 'tel2';
		try {
			await cuentaApi.confirmarTelefono(codigoTel);
			toast.show('success', 'Teléfono cambiado');
			pasoTel = 'pedir';
			telefono = '';
			telefonoClave = '';
			codigoTel = '';
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : 'Código inválido');
		} finally {
			enviando = null;
		}
	}

	// Baja voluntaria (AUTH-12): confirma con diálogo, verifica la clave,
	// sale de la sesión y avisa los 30 días de restauración.
	const darDeBaja = async () => {
		if (!claveBaja) {
			toast.show('error', 'Escribí tu clave para confirmar la baja');
			return;
		}
		if (!bajaConfirmada(textoBaja)) {
			toast.show('error', 'Escribí BAJA en mayúsculas para confirmar');
			return;
		}
		const ok = await confirmDialog.request({
			title: 'Dar de baja mi cuenta',
			message: 'Tu cuenta se elimina en 30 días. Si volvés a entrar, se restaura.',
			okLabel: 'Dar de baja',
			danger: true
		});
		if (!ok) return;
		enviando = 'baja';
		try {
			await cuentaApi.darDeBaja(claveBaja);
			session.logout();
			toast.show('success', 'Tu cuenta se elimina en 30 días. Si volvés a entrar, se restaura.');
			await goto('/feed');
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : caida('dar de baja'));
		} finally {
			enviando = null;
		}
	}

	onMount(() => {
		if (session.getListo() && !session.getAutenticado()) void goto('/login?redirect=/cuenta');
	});
</script>

<svelte:head><title>Mi cuenta — Posta</title></svelte:head>

<div class="mx-auto w-full max-w-xl px-3 py-4">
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
		{#if pasoTel === 'pedir'}
			<div class="mt-2 flex flex-col gap-2">
				<Field label="Teléfono nuevo"><input type="tel" bind:value={telefono} autocomplete="tel" /></Field>
				<Field label="Clave actual"><input type="password" bind:value={telefonoClave} autocomplete="current-password" /></Field>
				<Button variant="brand" loading={enviando === 'tel'} onclick={() => void pedirTelefono()}>Enviar código</Button>
			</div>
		{:else}
			<div class="mt-2 flex flex-col gap-2">
				<Field label="Código de 6 dígitos"><input bind:value={codigoTel} inputmode="numeric" maxlength="6" /></Field>
				<Button variant="brand" loading={enviando === 'tel2'} onclick={() => void confirmarTelefono()}>Confirmar</Button>
			</div>
		{/if}
	</section>

	<section class="mt-4 rounded-md border border-danger bg-paper-raised p-4">
		<h2 class="font-bold text-danger">Dar de baja mi cuenta</h2>
		<p class="mt-1 text-body text-ink-600">
			Tu cuenta se elimina en 30 días. Si volvés a entrar, se restaura.
		</p>
		<div class="mt-2 flex flex-col gap-2">
			<Field label="Confirmá con tu clave"><input type="password" bind:value={claveBaja} autocomplete="current-password" /></Field>
			<Field label="Escribí BAJA en mayúsculas"><input bind:value={textoBaja} autocomplete="off" placeholder="BAJA" /></Field>
			<Button variant="danger" disabled={!puedeDarDeBaja(claveBaja, textoBaja) || enviando === 'baja'} loading={enviando === 'baja'} onclick={() => void darDeBaja()}>Dar de baja</Button>
		</div>
	</section>
</div>
