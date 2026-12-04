<script lang="ts">
	/**
	 * @component AccountEditors
	 * @description Ajustes de cuenta (clave, email y baja) con sus editores.
	 * inline pencil editing. Rendered inside ajustes/datos; /cuenta redirects.
	 */
	import { goto } from '$app/navigation';
	import { accountApi } from '$lib/features/cuenta';
	import { session } from '$lib/stores.svelte';
	import { toast } from '$lib/stores.svelte';
	import Button from '$lib/diseno/primitives/Button.svelte';
	import Field from '$lib/diseno/primitives/Field.svelte';
	import Icon from '$lib/diseno/primitives/Icon.svelte';
	import { askConfirm } from '$lib/diseno/primitives/confirm.svelte';

	let currentPw = $state('');
	let newPw = $state('');
	let newEmail = $state('');
	let emailPw = $state('');
	let emailCode = $state('');
	let emailStep = $state<'pedir' | 'confirmar'>('pedir');
	let deactivatePw = $state('');
	let deactivateText = $state('');
	let sending = $state<string | null>(null);
	let contact = $state<Awaited<ReturnType<typeof accountApi.contactInfo>> | null>(null);
	// Row being edited (one open at a time); null = all collapsed.
	let editKey = $state<'password' | 'email' | null>(null);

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
		currentPw = '';
		newPw = '';
		newEmail = '';
		emailPw = '';
		emailCode = '';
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

	const deactivate = async () => {
		if (!deactivatePw) {
			toast.show('error', 'Escribí tu contraseña para confirmar la baja');
			return;
		}
		if (deactivateText.trim() !== 'BAJA') {
			toast.show('error', 'Escribí BAJA en mayúsculas para confirmar');
			return;
		}
		const ok = await askConfirm({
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
			await goto('/inicio');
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
