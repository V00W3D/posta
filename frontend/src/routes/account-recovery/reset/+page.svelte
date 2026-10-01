<script lang="ts">
	/**
	 * @component AccountRecoveryResetPage
	 * @description Pantalla 2 del recupero (UI-05): elige la clave nueva con el
	 *              token del enlace (?token=…, POST /account-recovery/reset). El token se
	 *              limpia de la URL con replaceState. Vencido: candado + Pedir
	 *              otro. Éxito: tilde + Ingresar. Cerrar-sesiones tildado por defecto
	 *              (se envía como `cerrar_sesiones`, AUTH-11).
	 */
	import { goto } from '$app/navigation';
	import { recoveryApi } from '$lib/features/auth/api';
	import { toast } from '$lib/stores/toast.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import PasswordField from '$lib/design-system/primitives/PasswordField.svelte';
	import ErrorBanner from '$lib/design-system/primitives/ErrorBanner.svelte';
	import { validatePassword, passwordChecks } from '$lib/utils/validation';
	import { ApiError } from '$lib/core/http';
	import {
		MENSAJE_ENLACE_VENCIDO,
		MENSAJE_EXITO,
		TITULO_ELEGIR,
		esEnlaceVencido,
		esErrorDeToken,
		leerToken,
		urlSinToken
	} from '../recovery-ui';
	import { CircleCheck, Circle, KeyRound, LockKeyhole } from '@lucide/svelte';

	let token = $state('');
	let clave = $state('');
	let confirm = $state('');
	let cerrarSesiones = $state(true);
	let error = $state('');
	let errorToken = $state(false);
	let cargando = $state(false);
	let exito = $state(false);

	let checks = $derived(passwordChecks(clave));
	let fortaleza = $derived(checks.score);
	let coinciden = $derived(!confirm || clave === confirm);
	let vencido = $derived(!exito && esEnlaceVencido(token, errorToken));

	// Propósito: lee ?token= una vez y lo borra del historial (replaceState),
	// para que nunca quede en el historial ni se envíe a terceros.
	$effect(() => {
		token = leerToken(window.location.search);
		if (window.location.search.includes('token=')) {
			window.history.replaceState(null, '', urlSinToken(window.location.href));
		}
	});

	// Propósito: resetea la clave con el token; el backend revoca las sesiones
	// (la casilla lo confirma). Token malo → tarjeta de vencido; clave débil
	// → error de campo con lector (role=alert).
	async function guardar(event: SubmitEvent) {
		event.preventDefault();
		if (!token) {
			errorToken = true;
			return;
		}
		const malClave = validatePassword(clave);
		if (malClave) {
			error = malClave;
			return;
		}
		if (clave !== confirm) {
			error = 'La confirmación no coincide con la clave nueva.';
			return;
		}
		cargando = true;
		error = '';
		try {
			await recoveryApi.resetear(token, clave, cerrarSesiones);
			token = '';
			exito = true;
			toast.show('success', MENSAJE_EXITO);
		} catch (e) {
			if (e instanceof ApiError && esErrorDeToken(e.code) && e.status === 400) {
				errorToken = true;
			} else if (e instanceof ApiError && e.status === 400) {
				error = e.message;
			} else {
				error = 'No se pudo guardar, probá de nuevo.';
			}
		} finally {
			cargando = false;
		}
	}
</script>

<svelte:head><title>Elegí tu contraseña nueva — Posta</title></svelte:head>

<main
	class="mx-auto grid w-full max-w-5xl grid-cols-1 gap-6 px-4 py-6 md:grid-cols-[1fr_auto_1fr] md:grid-rows-[auto_1fr_auto] md:gap-0 md:px-8 md:py-8"
>
	<!-- AI: logotipo -->
	<div class="flex items-center md:[grid-area:1/1]">
		<a href="/" class="font-display text-display-lg text-brand" aria-label="Posta, inicio">posta·</a>
	</div>

	<!-- AC: vacía -->
	<div class="hidden md:block md:[grid-area:1/2]" aria-hidden="true"></div>

	<!-- AD: volver a ingresar -->
	<p
		class="text-caption text-ink-600 max-md:-mt-2 md:[grid-area:1/3] md:justify-self-end md:self-center"
	>
		<a href="/login" class="font-bold text-brand underline hover:text-brand-hover"
			>Volver a ingresar</a
		>
	</p>

	<!-- CI: vacía -->
	<div class="hidden md:block md:[grid-area:2/1]" aria-hidden="true"></div>

	<!-- CC: tarjeta de 400 px -->
	<section
		aria-label="Elegí una contraseña nueva"
		class="w-full md:w-[400px] md:[grid-area:2/2] md:justify-self-center md:self-center md:border md:border-ink-300 md:bg-white md:p-8 md:shadow-sm max-md:-mx-4 max-md:w-[calc(100%+2rem)] max-md:px-4"
	>
		{#if exito}
			<p aria-hidden="true" class="text-5xl text-success">✓</p>
			<h1 class="mt-2 font-display text-display">CONTRASEÑA CAMBIADA</h1>
			<p role="status" class="mt-1 text-body text-ink-600">{MENSAJE_EXITO}</p>
			<Button
				variant="brand"
				size="md"
				class="mt-4 min-h-[44px] w-full"
				onclick={() => void goto('/login')}
			>
				Ingresar
			</Button>
		{:else if vencido}
			<p class="flex items-center gap-2 font-display text-display">
				<LockKeyhole
					size={24}
					strokeWidth={1.75}
					class="shrink-0 text-ink-600"
					aria-hidden="true"
				/>
				ENLACE VENCIDO
			</p>
			<p role="status" class="mt-1 text-body text-ink-600">{MENSAJE_ENLACE_VENCIDO}</p>
			<Button
				variant="brand"
				size="md"
				class="mt-4 min-h-[44px] w-full"
				onclick={() => void goto('/account-recovery')}
			>
				Pedir otro
			</Button>
		{:else}
			<h1 class="flex items-center gap-2 font-display text-display">
				<KeyRound size={24} strokeWidth={1.75} class="shrink-0 text-brand" aria-hidden="true" />
				{TITULO_ELEGIR}
			</h1>

			<form onsubmit={guardar} class="mt-4 space-y-4" novalidate>
				<div>
					<PasswordField
						label="Contraseña nueva"
						bind:value={clave}
						name="new-password"
						required
						autocomplete="new-password"
						aria-describedby="fuerza-clave"
					/>
					{#if clave}
						<div id="fuerza-clave" role="status" aria-live="polite" class="mt-1.5">
							<div class="flex items-center gap-1.5">
								{#each [1, 2, 3, 4, 5] as nivel}
									<span
										class="h-1 flex-1 {nivel <= fortaleza ? checks.color : 'bg-ink-200'}"
									></span>
								{/each}
								<span class="ml-1 text-caption text-ink-600">{checks.etiqueta}</span>
							</div>
							<ul class="mt-2 space-y-1 text-body">
								{#each [['8 caracteres como mínimo', checks.len], ['1 mayúscula', checks.may], ['1 minúscula', checks.min], ['1 número', checks.dig], ['1 caracter especial', checks.esp]] as [texto, ok]}
									<li class="flex items-center gap-2 {ok ? 'text-success' : 'text-ink-600'}">
										{#if ok}<CircleCheck size={16} strokeWidth={1.75} aria-hidden="true" />{:else}<Circle
												size={16}
												strokeWidth={1.75}
												aria-hidden="true"
											/>{/if}
										{texto}
									</li>
								{/each}
							</ul>
						</div>
					{/if}
				</div>
				<PasswordField
					label="Repetí la contraseña"
					bind:value={confirm}
					name="confirm-password"
					required
					autocomplete="new-password"
					error={!coinciden ? 'No coincide con la contraseña nueva.' : ''}
				/>
				<label class="flex cursor-pointer items-center gap-1.5 text-caption text-ink-600">
					<input
						type="checkbox"
						bind:checked={cerrarSesiones}
						class="h-3.5 w-3.5 accent-(--color-brand)"
					/>
					Cerrar la sesión en todos mis dispositivos
				</label>
				{#if error}<ErrorBanner message={error} />{/if}
				<Button
					variant="brand"
					size="md"
					type="submit"
					loading={cargando}
					disabled={cargando}
					class="min-h-[44px] w-full"
				>
					{cargando ? 'Guardando…' : 'Guardar contraseña'}
				</Button>
			</form>
		{/if}
	</section>

	<!-- CD: vacía -->
	<div class="hidden md:block md:[grid-area:2/3]" aria-hidden="true"></div>

	<!-- BI / BC / BD: vacías -->
	<div class="hidden md:block md:[grid-area:3/1]" aria-hidden="true"></div>
	<div class="hidden md:block md:[grid-area:3/2]" aria-hidden="true"></div>
	<div class="hidden md:block md:[grid-area:3/3]" aria-hidden="true"></div>
</main>
