<script lang="ts">
	/**
	 * @component AccountEditors
	 * @description Account settings (password, email, phone, deactivate) with
	 * inline pencil editing. Rendered inside ajustes/datos; /cuenta redirects.
	 */
	import { goto } from '$app/navigation';
	import { accountApi } from '$lib/features/auth';
	import { session } from '$lib/stores.svelte';
	import { toast } from '$lib/stores.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Field from '$lib/design-system/primitives/Field.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';

	let currentPw = $state('');
	let newPw = $state('');
	let newEmail = $state('');
	let emailPw = $state('');
	let emailCode = $state('');
	let emailStep = $state<'pedir' | 'confirmar'>('pedir');
	let newPhone = $state('');
	let phonePw = $state('');
	let phoneCode = $state('');
	let phoneStep = $state<'pedir' | 'confirmar'>('pedir');
	let deactivatePw = $state('');
	let deactivateText = $state('');
	let sending = $state<string | null>(null);
	let contact = $state<Awaited<ReturnType<typeof accountApi.contactInfo>> | null>(null);
	// Row being edited (one open at a time); null = all collapsed.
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
		emailStep = 'pedir';
		phoneStep = 'pedir';
		currentPw = '';
		newPw = '';
		newEmail = '';
		emailPw = '';
		emailCode = '';
		newPhone = '';
		phonePw = '';
		phoneCode = '';
	}

	const changePassword = async () => {
		sending = 'clave';
		try {
			await accountApi['cambiarKey'](currentPw, newPw);
			toast.show('success', 'Clave cambiada');
			closeEdit();
		} catch (e) {
			toast.error(e, 'cambiar la contraseña');
		} finally {
			sending = null;
		}
	}

	const requestEmail = async () => {
		sending = 'email';
		try {
			await accountApi['pedirEmail'](emailPw, newEmail);
			emailStep = 'confirmar';
			toast.show('success', 'Te enviamos un código al email nuevo');
		} catch (e) {
			toast.error(e, 'pedir el cambio');
		} finally {
			sending = null;
		}
	}

	const confirmEmail = async () => {
		sending = 'email2';
		try {
			await accountApi['confirmarEmail'](emailCode);
			toast.show('success', 'Email cambiado');
			closeEdit();
			await loadContact();
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : 'Código inválido');
		} finally {
			sending = null;
		}
	}

	const requestPhone = async () => {
		sending = 'tel';
		try {
			await accountApi['pedirTelefono'](phonePw, newPhone);
			phoneStep = 'confirmar';
			toast.show('success', 'Te enviamos un código al número nuevo');
		} catch (e) {
			toast.error(e, 'cambiar el teléfono');
		} finally {
			sending = null;
		}
	}

	const confirmPhone = async () => {
		sending = 'tel2';
		try {
			await accountApi['confirmarTelefono'](phoneCode);
			toast.show('success', 'Teléfono cambiado');
			closeEdit();
			await loadContact();
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : 'Código inválido');
		} finally {
			sending = null;
		}
	}

	// Voluntary deactivate: confirm dialog, verify password, logout, 30-day restore.
	const deactivate = async () => {
		if (!deactivatePw) {
			toast.show('error', 'Escribí tu contraseña para confirmar la baja');
			return;
		}
		if (deactivateText.trim() !== 'BAJA') {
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
		sending = 'baja';
		try {
			await accountApi['darDeBaja'](deactivatePw);
			session.logout();
			toast.show('success', 'Tu cuenta se elimina en 30 días. Si volvés a entrar, se restaura.');
			await goto('/feed');
		} catch (e) {
			toast.error(e, 'dar de baja');
		} finally {
			sending = null;
		}
	}

	// Purpose: shell guarantees session; load contact once it is ready.
	let started = $state(false);
	$effect(() => {
		if (!session.isLoading() && !started) {
			started = true;
			void loadContact();
		}
	});
</script>

<section class="round-lg mt-4 border border-ink-300 bg-paper-raised p-4">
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
			<Field label="Contraseña actual"><input class="field-control w-full" type="password" bind:value={currentPw} autocomplete="current-password" /></Field>
			<Field label="Contraseña nueva"><input class="field-control w-full" type="password" bind:value={newPw} autocomplete="new-password" /></Field>
			<div class="flex flex-wrap gap-2">
				<Button variant="brand" loading={sending === 'clave'} onclick={() => void changePassword()}>Guardar</Button>
				<Button variant="ghost" onclick={closeEdit}>Cancelar</Button>
			</div>
		</div>
	{/if}
</section>

<section class="round-lg mt-4 border border-ink-300 bg-paper-raised p-4">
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
		{#if emailStep === 'pedir'}
			<div class="mt-2 flex flex-col gap-2">
				<Field label="Email nuevo"><input class="field-control w-full" type="email" bind:value={newEmail} autocomplete="email" /></Field>
				<Field label="Contraseña actual"><input class="field-control w-full" type="password" bind:value={emailPw} autocomplete="current-password" /></Field>
				<div class="flex flex-wrap gap-2">
					<Button variant="brand" loading={sending === 'email'} onclick={() => void requestEmail()}>Enviar código</Button>
					<Button variant="ghost" onclick={closeEdit}>Cancelar</Button>
				</div>
			</div>
		{:else}
			<div class="mt-2 flex flex-col gap-2">
				<Field label="Código de 6 dígitos"><input class="field-control w-full" bind:value={emailCode} inputmode="numeric" maxlength="6" /></Field>
				<div class="flex flex-wrap gap-2">
					<Button variant="brand" loading={sending === 'email2'} onclick={() => void confirmEmail()}>Confirmar</Button>
					<Button variant="ghost" onclick={() => { emailStep = 'pedir'; emailCode = ''; }}>Volver y pedir otro código</Button>
				</div>
			</div>
		{/if}
	{/if}
</section>

<section class="round-lg mt-4 border border-ink-300 bg-paper-raised p-4">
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
		{#if phoneStep === 'pedir'}
			<div class="mt-2 flex flex-col gap-2">
				<Field label="Teléfono nuevo"><input class="field-control w-full" type="tel" bind:value={newPhone} autocomplete="tel" /></Field>
				<Field label="Contraseña actual"><input class="field-control w-full" type="password" bind:value={phonePw} autocomplete="current-password" /></Field>
				<div class="flex flex-wrap gap-2">
					<Button variant="brand" loading={sending === 'tel'} onclick={() => void requestPhone()}>Enviar código</Button>
					<Button variant="ghost" onclick={closeEdit}>Cancelar</Button>
				</div>
			</div>
		{:else}
			<div class="mt-2 flex flex-col gap-2">
				<Field label="Código de 6 dígitos"><input class="field-control w-full" bind:value={phoneCode} inputmode="numeric" maxlength="6" /></Field>
				<div class="flex flex-wrap gap-2">
					<Button variant="brand" loading={sending === 'tel2'} onclick={() => void confirmPhone()}>Confirmar</Button>
					<Button variant="ghost" onclick={() => { phoneStep = 'pedir'; phoneCode = ''; }}>Volver y pedir otro código</Button>
				</div>
			</div>
		{/if}
	{/if}
</section>

<section class="round-lg mt-4 border border-danger bg-paper-raised p-4">
	<h2 class="font-bold text-danger">Dar de baja mi cuenta</h2>
	<p class="mt-1 text-body text-ink-600">
		Tu cuenta se elimina en 30 días. Si volvés a entrar, se restaura.
	</p>
	<div class="mt-2 flex flex-col gap-2">
		<Field label="Confirmá con tu contraseña"><input class="field-control w-full" type="password" bind:value={deactivatePw} autocomplete="current-password" /></Field>
		<Field label="Escribí BAJA en mayúsculas"><input class="field-control w-full" bind:value={deactivateText} autocomplete="off" placeholder="BAJA" /></Field>
		<Button variant="danger" disabled={deactivatePw.trim().length === 0 || deactivateText.trim() !== 'BAJA' || sending === 'baja'} loading={sending === 'baja'} onclick={() => void deactivate()}>Dar de baja</Button>
	</div>
</section>
