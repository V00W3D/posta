<script lang="ts">
	import { caida } from '$lib/voz/mensajes';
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
	import AuthLayout from '$lib/features/auth/AuthLayout.svelte';
	import Icono from '$lib/design-system/primitives/Icono.svelte';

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
				error = caida('guardar, probá de nuevo.');
			}
		} finally {
			cargando = false;
		}
	}
</script>

<svelte:head><title>Elegí tu contraseña nueva — Posta</title></svelte:head>

<AuthLayout
	titulo={exito ? 'CONTRASEÑA CAMBIADA' : vencido ? 'ENLACE VENCIDO' : TITULO_ELEGIR}
	enlaceTexto="Volver a ingresar"
	enlaceHref="/login"
>
		{#if exito}
			<p aria-hidden="true" class="text-5xl text-success"><Icono nombre="Check" tamano={24} /></p>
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
			<p class="flex items-center gap-2 text-ink-600">
				<Icono nombre="LockKeyhole" tamano={24} clase="shrink-0" />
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
			<p class="flex items-center gap-2 text-brand">
				<Icono nombre="KeyRound" tamano={24} clase="shrink-0" />
			</p>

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
										{#if ok}<Icono nombre="CircleCheck" />{:else}<Icono nombre="Circle" />{/if}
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
</AuthLayout>
