<script lang="ts">
	import { caida } from '$lib/voz/messages';
	/**
	 * @component PrivacidadAjustes
	 * @description Sección Privacidad de /ajustes (UI-15 sobre PRIV-04): cuenta privada,
	 * quién puede escribirme, aparecer en búsquedas, foto/bio en el perfil y
	 * visibilidad por defecto. Guarda cada cambio en el acto (PATCH /me/ajustes).
	 */
	import { onMount } from 'svelte';
	import { http } from '$lib/core/http';
	import { Rutas } from '$lib/core/rutas';
	import type { MessagesFrom, DefaultVisibility } from '$lib/contracts/settings';
	import { toast } from '$lib/stores.svelte';
	import SettingsSection from '$lib/design-system/primitives/SettingsSection.svelte';
	import Switch from '$lib/design-system/primitives/Switch.svelte';

	type Ajustes = {
		laya_off: boolean;
		mostrar_reputacion: boolean;
		cuenta_privada: boolean;
		mensajes_de: MessagesFrom;
		aparece_en_busqueda: boolean;
		mostrar_foto: boolean;
		mostrar_bio: boolean;
		visibilidad_default: DefaultVisibility;
		excluidos_default: string[];
		avisos: Record<string, boolean>;
	};

	type BooleanField = 'laya_off' | 'mostrar_reputacion' | 'cuenta_privada' | 'aparece_en_busqueda' | 'mostrar_foto' | 'mostrar_bio';
	type SelectField = 'mensajes_de' | 'visibilidad_default';

	let ajustes = $state<Ajustes | null>(null);
	let loading = $state(true);
	let savingKey = $state<string | null>(null);
	let error = $state<string | null>(null);
	let exceptText = $state('');

	onMount(async () => {
		try {
			ajustes = await http.get<Ajustes>(Rutas.ReadSettings.path());
			exceptText = (ajustes.excluidos_default ?? []).join(', ');
		} catch {
			error = 'No se pudieron cargar tus ajustes. Reintentá.';
		} finally {
			loading = false;
		}
	});

	// Propósito: guarda cada cambio en el acto (optimista); si falla, revierte
	// al valor anterior y avisa. Los controles se bloquean mientras guarda.
	const persist = async (patch: Partial<Ajustes>) => {
		if (!ajustes || savingKey) return;
		const prev = $state.snapshot(ajustes);
		Object.assign(ajustes, patch);
		savingKey = Object.keys(patch)[0] ?? 'ajustes';
		error = null;
		try {
			ajustes = await http.patch<Ajustes>(Rutas.WriteSettings.path(), patch);
		} catch {
			ajustes = prev;
			error = caida('guardar. Reintentá.');
			toast.show('error', caida('guardar. Reintentá.'));
		} finally {
			savingKey = null;
		}
	}

	const onToggleField = (key: BooleanField, next: boolean) => {
		void persist({ [key]: next } as Partial<Ajustes>);
	}

	const onSelectField = (e: Event, key: SelectField) => {
		const value = (e.currentTarget as HTMLSelectElement).value;
		void persist({ [key]: value } as Partial<Ajustes>);
	}

	// Propósito: guarda el excepto fijo (usuarios o grupos, separados por coma).
	const saveExcept = () => {
		const picked = [...new Set(exceptText.split(/[,\n]/).map((u) => u.trim().replace(/^@+/, '').toLowerCase()).filter(Boolean))].slice(0, 50);
		exceptText = picked.join(', ');
		void persist({ excluidos_default: picked } as Partial<Ajustes>);
	}
</script>

<SettingsSection titulo="Privacidad">
	{#if loading}
		<p class="mt-1 text-body text-ink-600">Cargando tus ajustes…</p>
	{:else if ajustes}
		{@const busy = savingKey !== null}
		<div class="mt-3 flex flex-col gap-4 text-body">
			<div>
				<h3 class="font-display text-base font-bold text-ink-900">IA en tus chats</h3>
				<ul class="round-lg mt-2 flex flex-col divide-y divide-ink-200 border border-ink-300 bg-paper">
					<li class="flex items-center justify-between gap-3 px-3 py-2">
						<div>
							<p class="font-bold">Apagar la IA en todos mis chats</p>
							<p class="text-caption text-ink-600">No clasifica tus directos ni muestra resúmenes ni acuerdos.</p>
						</div>
						<Switch bind:checked={ajustes.laya_off} onToggle={(v) => onToggleField('laya_off', v)} disabled={busy} aria-label="Apagar la IA en todos mis chats" />
					</li>
					<li class="flex items-center justify-between gap-3 px-3 py-2">
						<div>
							<p class="font-bold">Mostrar mi reputación en mi perfil</p>
							<p class="text-caption text-ink-600">Los demás ven cuántos tratos salieron bien o mal.</p>
						</div>
						<Switch bind:checked={ajustes.mostrar_reputacion} onToggle={(v) => onToggleField('mostrar_reputacion', v)} disabled={busy} aria-label="Mostrar mi reputación en mi perfil" />
					</li>
				</ul>
			</div>
			<div>
				<h3 class="font-display text-base font-bold text-ink-900">Tu cuenta</h3>
				<ul class="round-lg mt-2 flex flex-col divide-y divide-ink-200 border border-ink-300 bg-paper">
					<li class="flex items-center justify-between gap-3 px-3 py-2">
						<div>
							<p class="font-bold">Cuenta privada</p>
							<p class="text-caption text-ink-600">Aprobás a cada persona que te sigue.</p>
						</div>
						<Switch bind:checked={ajustes.cuenta_privada} onToggle={(v) => onToggleField('cuenta_privada', v)} disabled={busy} aria-label="Cuenta privada" />
					</li>
					<li class="flex items-center justify-between gap-3 px-3 py-2">
						<div>
							<p class="font-bold">¿Quién puede escribirme?</p>
						</div>
						<select class="round-md border border-ink-300 bg-paper-raised px-2 py-1 text-body" value={ajustes.mensajes_de} onchange={(e) => onSelectField(e, 'mensajes_de')} disabled={busy} aria-label="¿Quién puede escribirme?">
							<option value="todos">Todos</option>
							<option value="seguidos">Gente que sigo</option>
							<option value="nadie">Nadie</option>
						</select>
					</li>
					<li class="flex items-center justify-between gap-3 px-3 py-2">
						<div>
							<p class="font-bold">Aparecer en las búsquedas</p>
							<p class="text-caption text-ink-600">Tu cuenta sale cuando buscan tu nombre.</p>
						</div>
						<Switch bind:checked={ajustes.aparece_en_busqueda} onToggle={(v) => onToggleField('aparece_en_busqueda', v)} disabled={busy} aria-label="Aparecer en las búsquedas" />
					</li>
					<li class="flex items-center justify-between gap-3 px-3 py-2">
						<div>
							<p class="font-bold">Mostrar mi foto</p>
							<p class="text-caption text-ink-600">Se ve en tu perfil.</p>
						</div>
						<Switch bind:checked={ajustes.mostrar_foto} onToggle={(v) => onToggleField('mostrar_foto', v)} disabled={busy} aria-label="Mostrar mi foto" />
					</li>
					<li class="flex items-center justify-between gap-3 px-3 py-2">
						<div>
							<p class="font-bold">Mostrar mi bio</p>
							<p class="text-caption text-ink-600">Se ve en tu perfil.</p>
						</div>
						<Switch bind:checked={ajustes.mostrar_bio} onToggle={(v) => onToggleField('mostrar_bio', v)} disabled={busy} aria-label="Mostrar mi bio" />
					</li>
					<li class="flex items-center justify-between gap-3 px-3 py-2">
						<div>
							<p class="font-bold">Visibilidad de mis publicaciones nuevas</p>
							<p class="text-caption text-ink-600">Quién las ve por defecto.</p>
						</div>
						<select class="round-md border border-ink-300 bg-paper-raised px-2 py-1 text-body" value={ajustes.visibilidad_default} onchange={(e) => onSelectField(e, 'visibilidad_default')} disabled={busy} aria-label="Visibilidad de mis publicaciones nuevas">
							<option value="publica">Pública</option>
							<option value="seguidores">Amigos</option>
						</select>
					</li>
					<li class="flex flex-col gap-2 px-3 py-2">
						<div>
							<p class="font-bold">Excluir siempre de mis publicaciones a:</p>
							<p class="text-caption text-ink-600">Usuarios o grupos, separados por coma. Se suma al excepto de cada posta.</p>
						</div>
						<div class="flex gap-2">
							<input type="text" bind:value={exceptText} placeholder="usuario, grupo" autocomplete="off" disabled={busy} aria-label="Excluir siempre de mis publicaciones a" class="round-md min-h-[44px] min-w-0 flex-1 border border-ink-300 bg-paper-raised px-2 text-body text-ink-900 placeholder:text-ink-500" />
							<button type="button" onclick={saveExcept} disabled={busy} class="round-md min-h-[44px] shrink-0 border border-ink-900 bg-paper-raised px-3 font-bold text-ink-900">Guardar</button>
						</div>
					</li>
				</ul>
			</div>
			<p class="text-body text-ink-600">Los avisos se configuran en <a class="underline" href="/ajustes/avisos">Avisos</a>.</p>
			{#if error}<p role="alert" class="text-body text-danger">{error}</p>{/if}
			{#if busy}<p class="text-caption text-ink-600" role="status">Guardando…</p>{/if}
		</div>
	{:else if error}
		<p role="alert" class="mt-1 text-body text-danger">{error}</p>
	{/if}
</SettingsSection>
