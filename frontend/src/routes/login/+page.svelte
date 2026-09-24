<script lang="ts">
	/**
	 * @component LoginPage
	 * @description Inicia sesión con identidad + contraseña y guarda el token
	 *              (localStorage con "recuérdame", sessionStorage sin él).
	 *              Plana editorial sobre papel: regla masthead, split en desktop.
	 */
	import { goto } from '$app/navigation';
	import { authApi } from '$lib/features/auth/api';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import Field from '$lib/design-system/primitives/Field.svelte';
	import { Eye, EyeOff, LogIn, TriangleAlert, Keyboard } from '@lucide/svelte';

	let identidad = $state('');
	let password = $state('');
	let recordar = $state(true);
	let error = $state('');
	let cargando = $state(false);
	let mostrarPassword = $state(false);
	let capsLock = $state(false);
	let sacudir = $state(false);

	/** Detecta Bloq Mayús en el campo de contraseña (keyup + click inicial). */
	function vigilarCaps(e: KeyboardEvent): void {
		if (e.getModifierState) capsLock = e.getModifierState('CapsLock');
	}

	// Propósito: valida, pide el token, lo persiste y vuelve a la cartelera.
	// Falla con banner + shake y toast si el backend rechaza las credenciales.
	async function entrar(event: SubmitEvent) {
		event.preventDefault();
		if (!identidad.trim() || !password) {
			error = 'Completá tu identidad y tu contraseña.';
			return;
		}
		cargando = true;
		error = '';
		try {
			const r = await authApi.login(identidad.trim(), password);
			session.login(r.token, r.user_id, recordar);
			toast.show('success', `Hola, ${identidad.trim()}`);
			await goto('/');
		} catch (e) {
			error = e instanceof Error ? e.message : 'No pudiste entrar, probá de nuevo.';
			toast.show('error', error);
			sacudir = true;
			setTimeout(() => (sacudir = false), 450);
		} finally {
			cargando = false;
		}
	}
</script>

<svelte:head><title>Iniciá sesión — Posta</title></svelte:head>

<style>
	@keyframes auth-shake {
		0%, 100% { transform: translateX(0); }
		25% { transform: translateX(-5px); }
		50% { transform: translateX(5px); }
		75% { transform: translateX(-3px); }
	}
	.auth-shake { animation: auth-shake 0.4s ease; }
</style>

<main class="mx-auto w-full max-w-4xl px-4 py-8">
	<header class="masthead-rule mb-8">
		<p class="type-kicker mb-1.5">Posta — Tu cuenta</p>
		<h1 class="font-display text-display-lg">Iniciá sesión</h1>
		<p class="mt-1 text-caption text-ink-600">Entrá para publicar y gestionar tus postas.</p>
	</header>

	<div class="grid grid-cols-1 gap-8 md:grid-cols-2 md:gap-0">
		<div class="md:pr-8">
			<p class="font-display text-display">El barrio se publica acá.</p>
			<p class="mt-2 max-w-sm text-body text-ink-600">
				Vendé, buscá, avisá: tu cuenta guarda tus postas en un solo lugar.
			</p>
			<p class="mt-4 text-body">
				¿No tenés cuenta? <a href="/register" class="underline hover:text-brand">Registrate</a>
			</p>
		</div>

		<form
			onsubmit={entrar}
			class="w-full max-w-xs space-y-4 md:border-l md:border-ink-300 md:pl-8"
			class:auth-shake={sacudir}
		>
			<Input
				label="Usuario o email"
				bind:value={identidad}
				placeholder="Ej.: juanvecino"
				required
				autocomplete="username"
			/>
			<Field label="Contraseña" required>
				{#snippet children(id)}
					<div class="relative">
						<input
							id={id}
							type={mostrarPassword ? 'text' : 'password'}
							bind:value={password}
							required
							autocomplete="current-password"
							onkeyup={vigilarCaps}
							onkeydown={vigilarCaps}
							class="field-control pr-10 placeholder:text-ink-600/50 focus:border-b-2 focus:border-b-brand {error
								? 'field-control-error'
								: ''}"
						/>
						<button
							type="button"
							class="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-ink-600 hover:text-ink-900"
							onclick={() => (mostrarPassword = !mostrarPassword)}
							aria-label={mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
						>
							{#if mostrarPassword}<EyeOff size={17} />{:else}<Eye size={17} />{/if}
						</button>
					</div>
				{/snippet}
			</Field>
			{#if capsLock}
				<p role="status" class="flex items-center gap-1.5 text-caption text-warning">
					<Keyboard size={14} /> Tenés Bloq Mayús activado.
				</p>
			{/if}

			<div class="flex flex-wrap items-center justify-between gap-2">
				<Field label="Mantené mi sesión">
					{#snippet children(id)}
						<label for={id} class="flex cursor-pointer items-center gap-2 text-body">
							<input id={id} type="checkbox" bind:checked={recordar} class="h-4 w-4 accent-(--color-brand)" />
							Recuérdame en este dispositivo
						</label>
					{/snippet}
				</Field>
				<a href="/account-recovery" class="text-body underline hover:text-brand">¿Olvidaste tu contraseña?</a>
			</div>

			{#if error}
				<p role="alert" class="flex items-start gap-2 border border-danger px-3 py-2 text-caption text-danger">
					<TriangleAlert size={15} class="mt-0.5 shrink-0" /> {error}
				</p>
			{/if}

			<Button
				variant="brand"
				size="md"
				type="submit"
				loading={cargando}
				disabled={cargando}
				class="min-h-[44px] w-full"
				style="border-radius:0"
			>
				{#if !cargando}<LogIn size={17} />{/if}
				{cargando ? 'Entrando…' : 'Entrar'}
			</Button>

			<p class="text-center"><a href="/" class="underline hover:text-brand">← Volver a la cartelera</a></p>
		</form>
	</div>
</main>
