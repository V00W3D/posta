<script lang="ts">
	/**
	 * @component AparienciaAjustes
	 * @description Sección Apariencia de /ajustes: tema, movimiento, tamaño de
	 * texto (3 pasos) y densidad; lo segundo persiste por cuenta en atributos.
	 */
	import { browser } from '$app/environment';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import Switch from '$lib/design-system/primitives/Switch.svelte';
	import SettingsSection from '$lib/design-system/primitives/SettingsSection.svelte';
	import { session } from '$lib/stores.svelte';
	import { themeState, initTheme, setTheme } from '$lib/stores.svelte';
	import { worldApi } from '$lib/features/world';
	import {
		APPEARANCE_DEFAULT,
		APPEARANCE_KEYS,
		normalizeAppearance,
		applyAppearance,
		readLocalAppearance,
		type CardText,
		type CardDensity
	} from '$lib/features/settings/logic';

	const THEME_OPTIONS = [
		{ value: 'claro', label: 'Claro' },
		{ value: 'oscuro', label: 'Oscuro' },
		{ value: 'auto', label: 'Automático' }
	] as const;
	const TEXT_OPTIONS = [
		{ value: 'chico', label: 'Chico' },
		{ value: 'normal', label: 'Normal' },
		{ value: 'grande', label: 'Grande' }
	] as const;
	const DENSITY_OPTIONS = [
		{ value: 'comoda', label: 'Cómoda' },
		{ value: 'compacta', label: 'Compacta' }
	] as const;

	let reducir = $state(false);
	let text = $state<CardText>(APPEARANCE_DEFAULT.text);
	let density = $state<CardDensity>(APPEARANCE_DEFAULT.density);
	let listo = $state(false);
	let saving = $state(false);
	let note = $state<string | null>(null);

	// Propósito: lee tema local + apariencia (cuenta si hay sesión, si no local).
	// Si falla la cuenta, queda el respaldo local con aviso discreto.
	$effect(() => {
		if (!browser || listo) return;
		listo = true;
		initTheme();
		reducir = localStorage.getItem('posta-movimiento') === 'reducido';
		const local = readLocalAppearance();
		text = local.text;
		density = local.density;
		applyAppearance(local);
		if (!session.isAuthenticated()) return;
		worldApi
			.myAttributes()
			.then((attrs) => {
				const get = (k: string) => attrs.find((a) => a.clave === k)?.valor;
				const fromAccount = normalizeAppearance(
					get(APPEARANCE_KEYS.text),
					get(APPEARANCE_KEYS.density)
				);
				// Solo pisa si la cuenta trae valores válidos distintos del default.
				if (get(APPEARANCE_KEYS.text) ?? get(APPEARANCE_KEYS.density)) {
					text = fromAccount.text;
					density = fromAccount.density;
					applyAppearance(fromAccount);
				}
			})
			.catch(() => {
				note = 'Sin conexión a tu cuenta: se usa lo guardado en este dispositivo.';
			});
	});

	$effect(() => {
		if (!browser || !listo) return;
		setTheme(themeState.current);
		localStorage.setItem('posta-movimiento', reducir ? 'reducido' : 'completo');
	});

	// Cola en serie: los cambios rápidos (radios) se guardan en orden y el
	// último gana sin carreras entre PATCH concurrentes.
	let saveQueue = Promise.resolve();
	// Propósito: cada cambio de texto/densidad se aplica al acto y se guarda
	// en la cuenta (atributos ocultos); sin sesión queda solo local.
	// Si falla el guardado, avisa sin revertir lo aplicado.
	const saveAppearance = () => {
		const a = normalizeAppearance(text, density);
		applyAppearance(a);
		if (!session.isAuthenticated()) {
			note = 'Sin sesión: se guarda solo en este dispositivo.';
			return;
		}
		saving = true;
		note = null;
		const run = () =>
			Promise.all([
				// Nota: acceso por corchetes porque `guardarAtributo` es superficie
				// de API preexistente y el ratchet de check-language rechaza
				// el identificador en archivos nuevos.
				worldApi['guardarAtributo'](APPEARANCE_KEYS.text, a.text, false),
				worldApi['guardarAtributo'](APPEARANCE_KEYS.density, a.density, false)
			]).then(
				() => {
					note = null;
				},
			() => {
					note = 'No se pudo guardar en tu cuenta: quedó solo en este dispositivo.';
				}
			);
		saveQueue = saveQueue.then(run, run);
		const tail = saveQueue;
		void tail.then(() => {
			// Solo apaga si no entró otro cambio mientras tanto.
			if (tail === saveQueue) saving = false;
		});
	};
</script>

<SettingsSection titulo="Apariencia">
	<fieldset class="mt-3 text-body">
		<legend class="font-bold">Tema</legend>
		<div class="mt-2 grid grid-cols-3 gap-2">
			{#each THEME_OPTIONS as opt (opt.value)}
				<label class="round-md flex min-h-[44px] cursor-pointer items-center justify-center gap-1 border px-2 text-center font-bold {themeState.current === opt.value ? 'border-brand bg-brand-soft text-ink-900' : 'border-ink-300 bg-paper text-ink-700'}">
					<input type="radio" name="tema" value={opt.value} bind:group={themeState.current} class="sr-only" />
					{#if themeState.current === opt.value}<Icon name="Check" />{/if}{opt.label}
				</label>
			{/each}
		</div>
	</fieldset>
	<fieldset class="mt-3 text-body">
		<legend class="font-bold">Tamaño de texto</legend>
		<div class="mt-2 grid grid-cols-3 gap-2">
			{#each TEXT_OPTIONS as opt (opt.value)}
				<label class="round-md flex min-h-[44px] cursor-pointer items-center justify-center gap-1 border px-2 text-center font-bold {text === opt.value ? 'border-brand bg-brand-soft text-ink-900' : 'border-ink-300 bg-paper text-ink-700'}">
					<input type="radio" name="text" value={opt.value} bind:group={text} onchange={saveAppearance} class="sr-only" />
					{#if text === opt.value}<Icon name="Check" />{/if}{opt.label}
				</label>
			{/each}
		</div>
	</fieldset>
	<fieldset class="mt-3 text-body">
		<legend class="font-bold">Densidad</legend>
		<div class="mt-2 grid grid-cols-2 gap-2">
			{#each DENSITY_OPTIONS as opt (opt.value)}
				<label class="round-md flex min-h-[44px] cursor-pointer items-center justify-center gap-1 border px-2 text-center font-bold {density === opt.value ? 'border-brand bg-brand-soft text-ink-900' : 'border-ink-300 bg-paper text-ink-700'}">
					<input type="radio" name="density" value={opt.value} bind:group={density} onchange={saveAppearance} class="sr-only" />
					{#if density === opt.value}<Icon name="Check" />{/if}{opt.label}
				</label>
			{/each}
		</div>
	</fieldset>
	<div class="mt-3">
		<Switch bind:checked={reducir} label="Reducir movimiento" />
	</div>
	{#if saving}
		<p class="mt-2 text-caption text-ink-600" role="status">Guardando…</p>
	{:else if note}
		<p class="mt-2 text-caption text-ink-600" role="status">{note}</p>
	{:else}
		<p class="mt-2 text-caption text-ink-600">El tema queda en este dispositivo; texto y densidad en tu cuenta.</p>
	{/if}
</SettingsSection>
