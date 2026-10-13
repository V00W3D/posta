<script lang="ts">
	/**
	 * @component SeguridadResumen
	 * @description Tarjeta Seguridad de /ajustes: enlaza a /cuenta, /verify y /sesiones
	 * sin duplicar formularios; cerrar las demás pide confirmación.
	 */
	import { onMount } from 'svelte';
	import { accountApi, createSessions } from '$lib/features/auth';
	import { timeAgo } from '$lib/utils';
	import { session } from '$lib/stores.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import SettingsSection from '$lib/design-system/primitives/SettingsSection.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';

	// Propósito: vista previa de sesiones; la carga y los cierres viven en el
	// estado compartido (misma lógica que /sesiones).
	const st = createSessions();
	let contact = $state<Awaited<ReturnType<typeof accountApi.contactInfo>> | null>(null);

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
	<p class="mt-1 text-body text-ink-600">La cambiás desde <a class="font-bold underline" href="/ajustes/datos">Mi cuenta</a>.</p>
</SettingsSection>

<SettingsSection titulo="Email">
	<p class="mt-1 text-body font-bold text-ink-900">{contact?.email ?? '…'}</p>
	<p class="mt-1 text-body text-ink-600">
		{#if (contact?.email_verificado ?? session.isEmailVerified())}<span class="font-bold text-green-700"><Icon name="Check" /> Verificado</span>{:else}<a class="font-bold underline" href="/verify">Verificar</a>{/if}
		· <a class="font-bold underline" href="/ajustes/datos">Cambiar</a>
	</p>
</SettingsSection>

<SettingsSection titulo="Teléfono">
	<p class="mt-1 text-body font-bold text-ink-900">{contact?.phone ?? 'Sin teléfono cargado'}</p>
	<p class="mt-1 text-body text-ink-600">
		{#if contact?.phone && contact.phone_verificado}<span class="font-bold text-green-700"><Icon name="Check" /> Verificado</span>
			{:else if contact?.phone}<a class="font-bold underline" href="/verify">Verificar</a>{/if}
		{#if contact?.phone} · {/if}<a class="font-bold underline" href="/ajustes/datos">{(contact?.phone ? 'Cambiar' : 'Agregar')}</a>
	</p>
</SettingsSection>

<SettingsSection titulo="Sesiones">
	<h3 class="mt-4 font-display text-base font-bold text-ink-900">Abiertas ahora</h3>
	{#if st.loading()}
		<p class="mt-1 text-body text-ink-600">Cargando sesiones…</p>
	{:else if st.failed()}
		<p role="alert" class="mt-1 text-body text-danger">No se pudieron cargar las sesiones. <a class="font-bold underline" href="/sesiones">Abrir sesiones</a></p>
	{:else if st.sessions().length === 0}
		<p class="mt-1 text-body text-ink-600">Sin sesiones. <a class="font-bold underline" href="/sesiones">Ver detalle</a></p>
	{:else}
		<ul class="mt-2 flex flex-col gap-2 text-body">
			{#each st.sessions().slice(0, 3) as s (s.family_id)}
				<li class="flex items-center justify-between gap-2">
					<span>{s.navegador} · {s.sistema} · {s.actual ? 'Este dispositivo' : `activa ${timeAgo(s.last_seen_at)}`}</span>
					{#if s.actual}
						<span class="shrink-0 font-bold text-green-700">En uso</span>
					{:else}
						<Button variant="ghost" size="sm" disabled={st.closing() === s.family_id} onclick={() => void st.closeOne(s)}>
							{st.closing() === s.family_id ? 'Cerrando…' : 'Cerrar'}
						</Button>
					{/if}
				</li>
			{/each}
		</ul>
		<div class="mt-2 flex flex-wrap gap-2">
			<Button variant="secondary" onclick={() => void st.closeOthers()} disabled={st.closing() !== null || st.sessions().filter((s) => !s.actual).length === 0}>
				{st.closing() !== null ? 'Cerrando…' : 'Cerrar todas las demás'}
			</Button>
			<a class="inline-flex min-h-[24px] items-center self-center font-bold underline" href="/sesiones">Ver todas</a>
		</div>
	{/if}
</SettingsSection>
