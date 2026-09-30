<script lang="ts">
	/**
	 * @component LoginPage
	 * @description Inicia sesión con identidad + contraseña; la sesión queda
	 *              en cookie HttpOnly y el usuario en memoria. "Recuérdame"
	 *              decide si la cookie persiste 30 días o muere al cerrar.
	 *              Vuelve a `?redirect=` interno o a /mapa.
	 */
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { authApi } from '$lib/features/auth/api';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import PasswordField from '$lib/design-system/primitives/PasswordField.svelte';
	import { swipeAuth } from '$lib/features/auth/auth-nav';
	import { AuthPage } from '$lib/features/auth/auth-page.svelte';
	import { destinoSeguro, mensajeErrorLogin } from '$lib/features/auth/login';
	import { ApiError } from '$lib/core/http';
	import { LogIn, ArrowBigUp } from '@lucide/svelte';
	import AuthHeader from '$lib/features/auth/AuthHeader.svelte';
	import ErrorBanner from '$lib/design-system/primitives/ErrorBanner.svelte';

	let identidad = $state('');
	let password = $state('');
	let recordar = $state(true);
	let error = $state('');
	let cargando = $state(false);

	/** Navegación auth + Bloq Mayús + shake (banner y botón quedan acá). */
	const auth = new AuthPage('/login');

	/** El banner se va en cuanto volvés a tocar un campo. En login no hay
	    hints de formato: ayudar a adivinar credenciales es regalarle el
	    trabajo al atacante (los hints viven en /register). */
	function limpiarError(): void {
		auth.limpiarError((v) => (error = v));
	}

	/** Quien ya tiene sesión no entra al form: vuelve al destino o a /mapa. */
	$effect(() => {
		if (session.listo && session.autenticado) {
			void goto(destinoSeguro(page.url.searchParams.get('redirect')));
		}
	});

	// Propósito: valida, abre la sesión por cookie, completa la identidad
	// con /auth/me y vuelve al destino interno (?redirect=) o a /mapa.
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
			const r = await authApi.login(identidad.trim(), password, recordar);
			const me = await authApi.me();
			session.login({ id: r.user_id, username: me.username, tipo_cuenta: me.tipo_cuenta, rol: me.rol });
			// LEG-01: versión nueva sin aceptar → a /terminos a aceptar antes de seguir.
			if (!r.terminos_aceptados) {
				toast.show('error', 'Cambiaron los términos: aceptalos para seguir.');
				await goto(`/terminos?pendiente=1&redirect=${encodeURIComponent(destinoSeguro(page.url.searchParams.get('redirect')))}`);
				return;
			}
			toast.show('success', r.restaurada ? '¡Bienvenidx de vuelta! Tu cuenta se restauró.' : `Hola, ${r.username}`);
			await goto(destinoSeguro(page.url.searchParams.get('redirect')));
		} catch (e) {
			error = e instanceof ApiError ? mensajeErrorLogin(e.status) : mensajeErrorLogin(undefined);
			toast.show('error', error);
			auth.agitar();
		} finally {
			cargando = false;
		}
	}
</script>

<svelte:head><title>Iniciá sesión — Posta</title></svelte:head>

<main class="mx-auto w-full max-w-4xl px-4 py-8" use:swipeAuth={'/login'}>
	<AuthHeader
		titulo="Iniciá sesión"
		bajada="Entrá para publicar y gestionar tus postas."
		volverHref="/mapa"
		volverTexto="← Volver al mundo"
	>
		{#snippet icono()}
			<LogIn size={24} strokeWidth={1.75} class="shrink-0 text-brand" aria-hidden="true" />
		{/snippet}
	</AuthHeader>

	<div class="grid grid-cols-1 gap-8 md:grid-cols-2 md:gap-0">
		<div class="md:pr-8">
			<p class="font-display text-display">Acá se publica tu feed.</p>
			<p class="mt-2 max-w-sm text-body text-ink-600">
				Vendé, buscá, avisá: tu cuenta guarda tus postas en un solo lugar.
			</p>
		</div>

		<form
			onsubmit={entrar}
			class="w-full space-y-4 md:border-l md:border-ink-300 md:pl-8"
			class:animate-shake={auth.sacudir}
		>
			<Input
				label="Usuario o email"
				bind:value={identidad}
				placeholder="Ej.: juan_perez"
				required
				autocomplete="username"
				onfocus={limpiarError}
			/>
			<PasswordField
				label="Contraseña"
				bind:value={password}
				required
				autocomplete="current-password"
				onfocus={limpiarError}
			>
				{#snippet aviso()}
					{#if auth.capsLock}
						<span role="status" title="Tenés Bloq Mayús activado" class="text-warning">
							<ArrowBigUp size={16} strokeWidth={1.75} />
						</span>
					{/if}
				{/snippet}
			</PasswordField>
			<p>
				<a href="/account-recovery" class="text-caption underline hover:text-brand"
					>¿Olvidaste tu contraseña?</a
				>
			</p>

			<label class="flex cursor-pointer items-center gap-1.5 text-caption text-ink-600">
				<input type="checkbox" bind:checked={recordar} class="h-3.5 w-3.5 accent-(--color-brand)" />
				Recuérdame
			</label>

			{#if error}
				<ErrorBanner message={error} />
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
