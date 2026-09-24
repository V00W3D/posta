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
	import PasswordField from '$lib/design-system/primitives/PasswordField.svelte';
	import { activarAuthNav, swipeAuth } from '$lib/features/auth/auth-nav';
	import { LogIn, TriangleAlert, ArrowBigUp, CircleCheck, Circle } from '@lucide/svelte';
	import { onMount } from 'svelte';

	let identidad = $state('');
	let password = $state('');
	let recordar = $state(true);
	let error = $state('');
	let cargando = $state(false);
	let capsLock = $state(false);
	let sacudir = $state(false);

	/** Requisitos de formato (nunca de existencia: el 401 no dice cuál falló). */
	let reqIdentidad = $derived(identidad.trim().length >= 3);
	let reqPassword = $derived(password.length >= 8);

	/** Campo con foco: la ayuda de la izquierda lo sigue. */
	let foco: 'identidad' | 'password' | null = $state(null);

	onMount(() => {
		const limpiar = activarAuthNav('/login');
		/* Bloq Mayús con toggle propio: getModifierState miente durante el
		   propio evento en varios navegadores. Se lee el estado real al
		   enfocar (fuera del evento es fiable) y se invierte en cada
		   pulsación de la tecla. */
		const alEnfocar = (e: FocusEvent) => {
			/* Un evento sintético lee el estado real del teclado (truco
			   estándar: fuera del evento físico no miente). */
			if ((e.target as HTMLElement | null)?.tagName === 'INPUT') {
				capsLock = new KeyboardEvent('keydown').getModifierState('CapsLock');
			}
		};
		const tecla = (e: KeyboardEvent) => {
			if (e.key === 'CapsLock') capsLock = !capsLock;
		};
		window.addEventListener('focusin', alEnfocar);
		window.addEventListener('keydown', tecla);
		return () => {
			limpiar();
			window.removeEventListener('focusin', alEnfocar);
			window.removeEventListener('keydown', tecla);
		};
	});

	/** El banner se va en cuanto volvés a tocar un campo. */
	function enfocar(campo: 'identidad' | 'password'): void {
		error = '';
		foco = campo;
	}

	/** Al salir, solo limpia si el foco abandonó el formulario (evita parpadeo al tabular). */
	function desenfocar(): void {
		requestAnimationFrame(() => {
			if (!(document.activeElement instanceof HTMLInputElement)) foco = null;
		});
	}

	/** Detecta Bloq Mayús (el listener vive en onMount, a nivel ventana). */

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

<main class="mx-auto w-full max-w-4xl px-4 py-8" use:swipeAuth={'/login'}>
	<p class="mb-4"><a href="/" class="text-caption underline hover:text-brand">← Volver a la cartelera</a></p>
	<header class="masthead-rule mb-8">
		<p class="type-kicker mb-1.5">Posta — Tu cuenta</p>
		<h1 class="flex items-center gap-3 font-display text-display-lg">
			<LogIn size={30} class="shrink-0 text-brand" aria-hidden="true" />
			Iniciá sesión
		</h1>
		<p class="mt-1 text-caption text-ink-600">Entrá para publicar y gestionar tus postas.</p>
	</header>

	<div class="grid grid-cols-1 gap-8 md:grid-cols-2 md:gap-0">
		<div class="md:pr-8">
			<p class="font-display text-display">El barrio se publica acá.</p>
			<p class="mt-2 max-w-sm text-body text-ink-600">
				Vendé, buscá, avisá: tu cuenta guarda tus postas en un solo lugar.
			</p>
			<ul class="mt-6 min-h-14 space-y-2 text-body" aria-live="polite">
				{#if foco === 'password'}
					<li class="flex items-center gap-2 {reqPassword ? 'text-success' : 'text-ink-600'}">
						{#if reqPassword}<CircleCheck size={15} />{:else}<Circle size={15} />{/if}
						8 caracteres como mínimo
					</li>
				{:else if foco === 'identidad'}
					<li class="flex items-center gap-2 {reqIdentidad ? 'text-success' : 'text-ink-600'}">
						{#if reqIdentidad}<CircleCheck size={15} />{:else}<Circle size={15} />{/if}
						3 letras como mínimo
					</li>
					<li class="flex items-center gap-2 {reqIdentidad ? 'text-success' : 'text-ink-600'}">
						{#if reqIdentidad}<CircleCheck size={15} />{:else}<Circle size={15} />{/if}
						Tu usuario o tu email, como lo registraste
					</li>
				{/if}
			</ul>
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
				onfocus={() => enfocar('identidad')}
				onblur={desenfocar}
			/>
			<PasswordField label="Contraseña" bind:value={password} required autocomplete="current-password" onfocus={() => enfocar('password')} onblur={desenfocar}>
				{#snippet aviso()}
					{#if capsLock}
						<span role="status" title="Tenés Bloq Mayús activado" class="text-warning">
							<ArrowBigUp size={15} />
						</span>
					{/if}
				{/snippet}
			</PasswordField>
			<p><a href="/account-recovery" class="text-caption underline hover:text-brand">¿Olvidaste tu contraseña?</a></p>

			<label class="flex cursor-pointer items-center gap-1.5 text-caption text-ink-600">
				<input type="checkbox" bind:checked={recordar} class="h-3.5 w-3.5 accent-(--color-brand)" />
				Recuérdame
			</label>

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
			>
				{cargando ? 'Entrando…' : 'Entrar'}
			</Button>

			<p class="text-center text-body">
				¿No tenés cuenta? <a href="/register" class="underline hover:text-brand">Registrate</a>
			</p>
		</form>
	</div>
</main>
