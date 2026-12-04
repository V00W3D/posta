<script lang="ts">
	/**
	 * @component SeguridadResumen
	 * @description Tarjetas de Seguridad en /ajustes: contraseña, email y las
	 * sesiones abiertas por dispositivo, que se despliegan en una ficha con
	 * todos los datos técnicos. No hay página aparte de sesiones.
	 */
	import { onMount } from 'svelte';
	import { accountApi, createSessions, verifyApi } from '$lib/features/cuenta';
	import { timeAgo } from '$lib/utils';
	import { session, toast } from '$lib/stores.svelte';
	import Icon from '$lib/diseno/primitives/Icon.svelte';
	import SettingsSection from '$lib/diseno/primitives/SettingsSection.svelte';
	import Button from '$lib/diseno/primitives/Button.svelte';
	import Modal from '$lib/diseno/primitives/Modal.svelte';
	import PasswordField from '$lib/diseno/primitives/PasswordField.svelte';
	import Input from '$lib/diseno/primitives/Input.svelte';
	import DeviceIcon from '$lib/diseno/primitives/DeviceIcon.svelte';
	import PlatformIcon from '$lib/diseno/primitives/PlatformIcon.svelte';

	const st = createSessions();
	let contact = $state<Awaited<ReturnType<typeof accountApi.contactInfo>> | null>(null);

	/** Segundos que faltan para poder reenviar el correo (cupo del servidor). */
	let esperaReenvio = $state(0);
	let reenviando = $state(false);

	$effect(() => {
		if (esperaReenvio <= 0) return;
		const t = setTimeout(() => (esperaReenvio -= 1), 1000);
		return () => clearTimeout(t);
	});

	/** Manda de nuevo el enlace de verificación y arranca la cuenta atrás. */
	const reenviarVerificacion = async (): Promise<void> => {
		if (esperaReenvio > 0 || reenviando) return;
		const correo = contact?.email ?? '';
		if (!correo) return;
		reenviando = true;
		try {
			await verifyApi.pedirEmail(correo);
			esperaReenvio = 60;
			toast.show('success', `Te mandamos el enlace a ${correo}.`);
		} catch {
			toast.show('error', 'No se pudo reenviar. Probá en un minuto.');
			esperaReenvio = 60;
		} finally {
			reenviando = false;
		}
	};

	let verContrasena = $state(false);
	let claveAntes = $state('');
	let claveDespues = $state('');
	let claveRepetida = $state('');
	let errorContrasena = $state('');
	let guardandoContrasena = $state(false);

	let verCorreo = $state(false);
	let claveDeEmail = $state('');
	let correoDestino = $state('');
	let errorCorreo = $state('');
	let guardandoCorreo = $state(false);

	const CLAVE = 'Ocho caracteres, con mayúscula, minúscula, número y símbolo.';

	const abrirContrasena = (): void => {
		claveAntes = claveDespues = claveRepetida = errorContrasena = '';
		verContrasena = true;
	};

	const guardarContrasena = async (): Promise<void> => {
		errorContrasena = '';
		if (claveDespues !== claveRepetida) {
			errorContrasena = 'Las dos claves no coinciden.';
			return;
		}
		guardandoContrasena = true;
		try {
			const r = await accountApi.cambiarKey(claveAntes, claveDespues);
			verContrasena = false;
			toast.show('success', r.cerradas > 0 ? `Contraseña cambiada. Se cerraron ${r.cerradas} sesiones.` : 'Contraseña cambiada.');
			void st.load();
		} catch {
			errorContrasena = 'No se cambió. Revisá la clave claveAntes.';
		} finally {
			guardandoContrasena = false;
		}
	};

	const abrirCorreo = (): void => {
		claveDeEmail = correoDestino = errorCorreo = '';
		verCorreo = true;
	};

	const guardarCorreo = async (): Promise<void> => {
		errorCorreo = '';
		guardandoCorreo = true;
		try {
			await accountApi.pedirEmail(claveDeEmail, correoDestino);
			verCorreo = false;
			toast.show('success', 'Revisá el correo nuevo: hay un enlace para confirmar el cambio.');
			contact = await accountApi.contactInfo().catch(() => contact);
		} catch {
			errorCorreo = 'No se cambió. Revisá la clave y el correo.';
		} finally {
			guardandoCorreo = false;
		}
	};

	// Propósito: decir en palabras qué es cada dispositivo, sin jerga.
	const formaTexto = (s: { forma: string; cliente: string }): string => {
		if (s.cliente === 'programa') return 'Programa';
		const forma =
			s.forma === 'movil' ? 'Teléfono' : s.forma === 'tablet' ? 'Tablet' : s.forma === 'escritorio' ? 'Computadora' : '';
		if (!forma) return s.cliente === 'app' ? 'App' : 'Dispositivo';
		return s.cliente === 'app' ? `App · ${forma}` : forma;
	};

	onMount(async () => {
		void st.load();
		try {
			contact = await accountApi.contactInfo();
		} catch {
			contact = null;
		}
	});
</script>

<SettingsSection titulo="Contraseña">
	<p class="mt-1 text-body text-ink-600">{CLAVE}</p>
	<div class="mt-3"><Button variant="secondary" size="sm" onclick={abrirContrasena}>Cambiar contraseña</Button></div>
</SettingsSection>

<SettingsSection titulo="Email">
	<p class="mt-1 text-body font-bold text-ink-900">{contact?.email ?? '…'}</p>
	<p class="mt-1 text-body text-ink-600">
		{#if (contact?.email_verificado ?? session.isEmailVerified())}
			<span class="font-bold text-green-700"><Icon name="Check" /> Verificado</span>
		{:else}
			<span class="font-bold text-danger">Sin verificar</span>
			<span aria-hidden="true"> · </span>
			<button
				type="button"
				class="cursor-pointer font-bold underline underline-offset-2 hover:text-brand disabled:cursor-default disabled:text-ink-500 disabled:no-underline"
				disabled={esperaReenvio > 0 || reenviando}
				onclick={reenviarVerificacion}
			>
				{#if esperaReenvio > 0}
					Reenviar en {esperaReenvio} s
				{:else}
					{reenviando ? 'Enviando…' : 'Reenviar correo'}
				{/if}
			</button>
		{/if}
	</p>
	<div class="mt-3"><Button variant="secondary" size="sm" onclick={abrirCorreo}>Cambiar correo</Button></div>
</SettingsSection>

<SettingsSection titulo="Sesiones abiertas">
	<p class="mt-1 text-body text-ink-600">Si no reconocés un dispositivo, cerralo.</p>

	{#if st.loading()}
		<p class="mt-2 text-body text-ink-600">Cargando…</p>
	{:else if st.failed()}
		<p role="alert" class="mt-2 text-body text-danger">No se pudieron cargar.</p>
		<div class="mt-2"><Button variant="secondary" size="sm" onclick={() => void st.load()}>Reintentar</Button></div>
	{:else if st.sessions().length === 0}
		<p class="mt-2 text-body text-ink-600">Solo esta sesión.</p>
	{:else}
		<ul class="mt-2 flex flex-col gap-2">
			{#each st.sessions() as s (s.clave)}
				{@const cerrables = s.instancias.filter((i) => !i.actual).length}
				<li class="round-md border border-ink-300 bg-paper p-3">
					<div class="flex items-start gap-3">
						<span class="mt-0.5 text-ink-600"><DeviceIcon forma={s.forma} tamano={22} /></span>
						<div class="min-w-0 flex-1">
							<p class="flex flex-wrap items-center gap-x-2 gap-y-1 font-bold text-ink-900">
								<span class="truncate">{s.navegador}{s.modelo ? ` · ${s.modelo}` : ''}</span>
								{#if s.actual}
									<span class="round-md bg-brand px-2 py-0.5 text-caption font-bold text-white">Este dispositivo</span>
								{/if}
							</p>
							<p class="mt-0.5 flex items-center gap-1.5 text-caption text-ink-600">
								<PlatformIcon plataforma={s.plataforma} />
								<span>{s.sistema} · {formaTexto(s)}</span>
							</p>
							<p class="mt-1 text-caption text-ink-600">
								{s.instancias.length === 1 ? '1 sesión abierta' : `${s.instancias.length} sesiones abiertas`}
								· última vez {timeAgo(s.ultima)}
							</p>
						</div>
						{#if cerrables > 0}
							<Button
								variant="secondary"
								size="sm"
								loading={st.closing() === s.clave}
								disabled={st.closing() !== null}
								onclick={() => void st.closeOne(s)}
							>
								Cerrar
							</Button>
						{/if}
					</div>

					<details class="mt-2 border-t border-ink-200 pt-2">
						<summary class="cursor-pointer text-caption font-semibold text-ink-700">Detalles</summary>
						<dl class="mt-2 grid grid-cols-[auto_1fr] items-baseline gap-x-3 gap-y-1 text-caption">
							<dt class="text-ink-600">Navegador</dt>
							<dd class="text-ink-900">{s.navegador}</dd>
							<dt class="text-ink-600">Sistema</dt>
							<dd class="text-ink-900">{s.sistema}</dd>
							<dt class="text-ink-600">Tipo</dt>
							<dd class="text-ink-900">{s.cliente}</dd>
							{#if s.modelo}
								<dt class="text-ink-600">Modelo</dt>
								<dd class="text-ink-900">{s.modelo}</dd>
							{/if}
							<dt class="text-ink-600">IP</dt>
							<dd class="text-ink-900">{s.ip ?? 'no disponible'}</dd>
							<dt class="text-ink-600">Primer acceso</dt>
							<dd class="text-ink-900">{timeAgo(s.primera)}</dd>
							<dt class="text-ink-600">Último acceso</dt>
							<dd class="text-ink-900">{timeAgo(s.ultima)}</dd>
						</dl>

						<p class="mt-2 text-caption font-semibold text-ink-600">User-Agent</p>
						<p class="mt-0.5 break-all font-mono text-caption leading-snug text-ink-700">{s.agente || '—'}</p>

						<ul class="mt-2 flex flex-col gap-1 text-caption">
							{#each s.instancias as inst, i (inst.family_id)}
								<li class="flex items-center justify-between gap-2">
									<span class="min-w-0 truncate text-ink-700">
										{inst.actual ? 'Esta pestaña' : `Sesión ${i + 1}`}
										<span class="text-ink-600">· {timeAgo(inst.ultima)}</span>
									</span>
									{#if !inst.actual && s.instancias.length > 1}
										<button
											type="button"
											class="inline-flex min-h-11 shrink-0 cursor-pointer items-center whitespace-nowrap font-semibold text-ink-700 underline hover:text-brand"
											disabled={st.closing() !== null}
											onclick={() => void st.closeInstance(s, inst)}
										>
											Cerrar sesión
										</button>
									{/if}
								</li>
							{/each}
						</ul>
					</details>
				</li>
			{/each}
		</ul>

		<div class="mt-3">
			<Button
				variant="secondary"
				size="sm"
				onclick={() => void st.closeOthers()}
				loading={st.closing() === 'todas'}
				disabled={st.closing() !== null || st.sessions().every((s) => !s.instancias.some((i) => !i.actual))}
			>
				Cerrar las demás
			</Button>
		</div>
	{/if}
</SettingsSection>

<Modal bind:open={verContrasena} title="Cambiar contraseña" ancho="formulario" bloqueante={guardandoContrasena}>
	<div class="flex flex-col gap-3">
		<PasswordField bind:value={claveAntes} label="Contraseña actual" autocomplete="current-password" />
		<PasswordField bind:value={claveDespues} label="Contraseña nueva" autocomplete="new-password" />
		<PasswordField bind:value={claveRepetida} label="Repetir la nueva" autocomplete="new-password" error={errorContrasena} />
		<p class="text-caption text-ink-600">{CLAVE}</p>
	</div>
	{#snippet pie()}
		<div class="flex justify-end gap-2">
			<Button variant="secondary" onclick={() => (verContrasena = false)}>Cancelar</Button>
			<Button onclick={() => void guardarContrasena()} loading={guardandoContrasena} disabled={!claveAntes || !claveDespues || !claveRepetida}>
				Cambiar
			</Button>
		</div>
	{/snippet}
</Modal>

<Modal bind:open={verCorreo} title="Cambiar correo" ancho="formulario" bloqueante={guardandoCorreo}>
	<div class="flex flex-col gap-3">
		<p class="text-body text-ink-600">Mandamos un enlace al correo nuevo. El cambio se aplica cuando lo confirmás.</p>
		<Input bind:value={correoDestino} label="Correo nuevo" type="email" autocomplete="email" />
		<PasswordField bind:value={claveDeEmail} label="Contraseña actual" autocomplete="current-password" error={errorCorreo} />
	</div>
	{#snippet pie()}
		<div class="flex justify-end gap-2">
			<Button variant="secondary" onclick={() => (verCorreo = false)}>Cancelar</Button>
			<Button onclick={() => void guardarCorreo()} loading={guardandoCorreo} disabled={!claveDeEmail || !correoDestino}>
				Cambiar
			</Button>
		</div>
	{/snippet}
</Modal>
