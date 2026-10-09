<script lang="ts">
	import { caida, ERROR_DELETE_PASSWORD, ERROR_DELETE_CONFIRM, ERROR_CODE_INVALID } from '$lib/voz/messages';
	/**
	 * @component CuentaPage
	 * @description Ajustes mínimos de la cuenta (AUTH-11 + AUTH-12): cambiar clave, email,
	 * teléfono y baja voluntaria con restauración de 30 días. Cada dato se edita
	 * en línea con el lápiz; sin formularios siempre visibles. Sin PERF-05.
	 */
	import { goto } from '$app/navigation';
	import { accountApi } from '$lib/features/auth/api';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Field from '$lib/design-system/primitives/Field.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';
	import { bajaConfirmada } from '$lib/features/settings';
	import { puedeDarDeBaja } from '$lib/features/settings/datos';

	let actual = $state('');
	let nueva = $state('');
	let emailNuevo = $state('');
	let emailKey = $state('');
	let codigo = $state('');
	let pasoEmail = $state<'pedir' | 'confirmar'>('pedir');
	let telefono = $state('');
	let telefonoKey = $state('');
	let codigoTel = $state('');
	let pasoTel = $state<'pedir' | 'confirmar'>('pedir');
	let keyBaja = $state('');
	let textoBaja = $state('');
	let enviando = $state<string | null>(null);
	let contact = $state<Awaited<ReturnType<typeof accountApi.contactInfo>> | null>(null);
	// Fila en edición (una sola abierta por vez); null = todo colapsado.
	let editKey = $state<'password' | 'email' | 'phone' | null>(null);

	const loadContact = async () => {
		try {
			contact = await accountApi.contactInfo();
		} catch {
			contact = null;
		}
	};

	const closeEdit = () => {
		editKey = null;
		pasoEmail = 'pedir';
		pasoTel = 'pedir';
		actual = '';
		nueva = '';
		emailNuevo = '';
		emailKey = '';
		codigo = '';
		telefono = '';
		telefonoKey = '';
		codigoTel = '';
	}

	const cambiarKey = async () => {
		enviando = 'clave';
		try {
			await accountApi.cambiarKey(actual, nueva);
			toast.show('success', 'Clave cambiada');
			closeEdit();
		} catch (e) {
			toast.error(e, 'cambiar la contraseña');
		} finally {
			enviando = null;
		}
	}

	const pedirEmail = async () => {
		enviando = 'email';
		try {
			await accountApi.pedirEmail(emailKey, emailNuevo);
			pasoEmail = 'confirmar';
			toast.show('success', 'Te enviamos un código al email nuevo');
		} catch (e) {
			toast.error(e, 'pedir el cambio');
		} finally {
			enviando = null;
		}
	}

	const confirmarEmail = async () => {
		enviando = 'email2';
		try {
			await accountApi.confirmarEmail(codigo);
			toast.show('success', 'Email cambiado');
			closeEdit();
			await loadContact();
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : ERROR_CODE_INVALID);
		} finally {
			enviando = null;
		}
	}

	const pedirTelefono = async () => {
		enviando = 'tel';
		try {
			await accountApi.pedirTelefono(telefonoKey, telefono);
			pasoTel = 'confirmar';
			toast.show('success', 'Te enviamos un código al número nuevo');
		} catch (e) {
			toast.error(e, 'cambiar el teléfono');
		} finally {
			enviando = null;
		}
	}

	const confirmarTelefono = async () => {
		enviando = 'tel2';
		try {
			await accountApi.confirmarTelefono(codigoTel);
			toast.show('success', 'Teléfono cambiado');
			closeEdit();
			await loadContact();
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : ERROR_CODE_INVALID);
		} finally {
			enviando = null;
		}
	}

	// Baja voluntaria (AUTH-12): confirma con diálogo, verifica la clave,
	// sale de la sesión y avisa los 30 días de restauración.
	const darDeBaja = async () => {
		if (!keyBaja) {
			toast.show('error', ERROR_DELETE_PASSWORD);
			return;
		}
		if (!bajaConfirmada(textoBaja)) {
			toast.show('error', ERROR_DELETE_CONFIRM);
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
			await accountApi.darDeBaja(keyBaja);
			session.logout();
			toast.show('success', 'Tu cuenta se elimina en 30 días. Si volvés a entrar, se restaura.');
			await goto('/feed');
		} catch (e) {
			toast.error(e, 'dar de baja');
		} finally {
			enviando = null;
		}
	}

	// Propósito: esperar a session.refresh() del layout antes de decidir;
	// el onMount con isReady() perdía la carrera si la sesión no estaba lista.
	let sessionReady = $state(false);
	$effect(() => {
		if (!session.isLoading() && !sessionReady) {
			sessionReady = true;
			if (!session.isAuthenticated()) void goto('/login?redirect=/cuenta');
			else void loadContact();
		}
	});
</script>

<svelte:head><title>Mi cuenta — Posta</title></svelte:head>

<div class="mx-auto w-full max-w-xl px-3 py-4">
	<h1 class="font-display text-xl font-bold text-ink-900">Mi cuenta</h1>

	<section class="mt-4 border border-ink-300 bg-paper-raised p-4">
		<div class="flex items-center justify-between gap-2">
			<div>
				<h2 class="font-bold text-ink-900">Contraseña</h2>
				<p class="mt-1 text-body text-ink-600" aria-hidden="true">••••••••</p>
			</div>
			{#if editKey !== 'password'}
				<button type="button" onclick={() => (editKey = 'password')} aria-label="Cambiar contraseña" class="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center text-ink-600 hover:bg-ink-100"><Icon name="Pencil" /></button>
			{/if}
		</div>
		{#if editKey === 'password'}
			<div class="mt-2 flex flex-col gap-2">
				<Field label="Contraseña actual"><input class="field-control w-full" type="password" bind:value={actual} autocomplete="current-password" /></Field>
				<Field label="Contraseña nueva"><input class="field-control w-full" type="password" bind:value={nueva} autocomplete="new-password" /></Field>
				<div class="flex flex-wrap gap-2">
					<Button variant="brand" loading={enviando === 'clave'} onclick={() => void cambiarKey()}>Guardar</Button>
					<Button variant="ghost" onclick={closeEdit}>Cancelar</Button>
				</div>
			</div>
		{/if}
	</section>

	<section class="mt-4 border border-ink-300 bg-paper-raised p-4">
		<div class="flex items-center justify-between gap-2">
			<div>
				<h2 class="font-bold text-ink-900">Email</h2>
				<p class="mt-1 text-body text-ink-600">{contact?.email ?? '…'}</p>
				{#if contact && (contact.email_verificado ?? session.isEmailVerified())}
					<p class="mt-1 text-caption font-bold text-green-700"><Icon name="Check" /> Verificado</p>
				{:else if contact}
					<p class="mt-1 text-caption"><a class="font-bold underline" href="/verify">Verificar</a></p>
				{/if}
			</div>
			{#if editKey !== 'email'}
				<button type="button" onclick={() => (editKey = 'email')} aria-label="Cambiar email" class="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center text-ink-600 hover:bg-ink-100"><Icon name="Pencil" /></button>
			{/if}
		</div>
		{#if editKey === 'email'}
			{#if pasoEmail === 'pedir'}
				<div class="mt-2 flex flex-col gap-2">
					<Field label="Email nuevo"><input class="field-control w-full" type="email" bind:value={emailNuevo} autocomplete="email" /></Field>
					<Field label="Contraseña actual"><input class="field-control w-full" type="password" bind:value={emailKey} autocomplete="current-password" /></Field>
					<div class="flex flex-wrap gap-2">
						<Button variant="brand" loading={enviando === 'email'} onclick={() => void pedirEmail()}>Enviar código</Button>
						<Button variant="ghost" onclick={closeEdit}>Cancelar</Button>
					</div>
				</div>
			{:else}
				<div class="mt-2 flex flex-col gap-2">
					<Field label="Código de 6 dígitos"><input class="field-control w-full" bind:value={codigo} inputmode="numeric" maxlength="6" /></Field>
					<div class="flex flex-wrap gap-2">
						<Button variant="brand" loading={enviando === 'email2'} onclick={() => void confirmarEmail()}>Confirmar</Button>
						<Button variant="ghost" onclick={() => { pasoEmail = 'pedir'; codigo = ''; }}>Volver y pedir otro código</Button>
					</div>
				</div>
			{/if}
		{/if}
	</section>

	<section class="mt-4 border border-ink-300 bg-paper-raised p-4">
		<div class="flex items-center justify-between gap-2">
			<div>
				<h2 class="font-bold text-ink-900">Teléfono</h2>
				<p class="mt-1 text-body text-ink-600">{contact?.phone ?? 'Sin teléfono cargado'}</p>
				{#if contact?.phone && contact.phone_verificado}
					<p class="mt-1 text-caption font-bold text-green-700"><Icon name="Check" /> Verificado</p>
				{:else if contact?.phone}
					<p class="mt-1 text-caption"><a class="font-bold underline" href="/verify">Verificar</a></p>
				{/if}
			</div>
			{#if editKey !== 'phone'}
				<button type="button" onclick={() => (editKey = 'phone')} aria-label={contact?.phone ? 'Cambiar teléfono' : 'Agregar teléfono'} class="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center text-ink-600 hover:bg-ink-100"><Icon name="Pencil" /></button>
			{/if}
		</div>
		{#if editKey === 'phone'}
			{#if pasoTel === 'pedir'}
				<div class="mt-2 flex flex-col gap-2">
					<Field label="Teléfono nuevo"><input class="field-control w-full" type="tel" bind:value={telefono} autocomplete="tel" /></Field>
					<Field label="Contraseña actual"><input class="field-control w-full" type="password" bind:value={telefonoKey} autocomplete="current-password" /></Field>
					<div class="flex flex-wrap gap-2">
						<Button variant="brand" loading={enviando === 'tel'} onclick={() => void pedirTelefono()}>Enviar código</Button>
						<Button variant="ghost" onclick={closeEdit}>Cancelar</Button>
					</div>
				</div>
			{:else}
				<div class="mt-2 flex flex-col gap-2">
					<Field label="Código de 6 dígitos"><input class="field-control w-full" bind:value={codigoTel} inputmode="numeric" maxlength="6" /></Field>
					<div class="flex flex-wrap gap-2">
						<Button variant="brand" loading={enviando === 'tel2'} onclick={() => void confirmarTelefono()}>Confirmar</Button>
						<Button variant="ghost" onclick={() => { pasoTel = 'pedir'; codigoTel = ''; }}>Volver y pedir otro código</Button>
					</div>
				</div>
			{/if}
		{/if}
	</section>

	<section class="mt-4 border border-danger bg-paper-raised p-4">
		<h2 class="font-bold text-danger">Dar de baja mi cuenta</h2>
		<p class="mt-1 text-body text-ink-600">
			Tu cuenta se elimina en 30 días. Si volvés a entrar, se restaura.
		</p>
		<div class="mt-2 flex flex-col gap-2">
			<Field label="Confirmá con tu contraseña"><input class="field-control w-full" type="password" bind:value={keyBaja} autocomplete="current-password" /></Field>
			<Field label="Escribí BAJA en mayúsculas"><input class="field-control w-full" bind:value={textoBaja} autocomplete="off" placeholder="BAJA" /></Field>
			<Button variant="danger" disabled={!puedeDarDeBaja(keyBaja, textoBaja) || enviando === 'baja'} loading={enviando === 'baja'} onclick={() => void darDeBaja()}>Dar de baja</Button>
		</div>
	</section>
</div>
