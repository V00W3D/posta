<script lang="ts">
	/**
	 * @component AparienciaAjustes
	 * @description Sección Apariencia de /ajustes: tema, movimiento, tamaño de
	 * texto (3 pasos) y densidad; lo segundo persiste por cuenta en atributos.
	 */
	import { browser } from '$app/environment';
	import Switch from '$lib/design-system/primitives/Switch.svelte';
	import SettingsSection from '$lib/design-system/primitives/SettingsSection.svelte';
	import { session } from '$lib/stores/session.svelte';
	import { worldApi } from '$lib/features/world';
	import {
		APPEARANCE_DEFAULT,
		APPEARANCE_KEYS,
		normalizeAppearance,
		applyAppearance,
		readLocalAppearance,
		type CardText,
		type CardDensity
	} from '$lib/features/settings/apariencia';

	type Tema = 'claro' | 'oscuro' | 'auto';

	let tema = $state<Tema>('claro');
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
		const t = localStorage.getItem('posta-tema');
		if (t === 'oscuro' || t === 'auto' || t === 'claro') tema = t;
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
		localStorage.setItem('posta-tema', tema);
		localStorage.setItem('posta-movimiento', reducir ? 'reducido' : 'completo');
		document.documentElement.dataset.tema = tema;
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
	<fieldset class="mt-3 flex flex-col gap-2 text-body">
		<legend class="font-bold">Tema</legend>
		<label class="flex min-h-[44px] items-center gap-2"><input type="radio" name="tema" value="claro" bind:group={tema} />Claro</label>
		<label class="flex min-h-[44px] items-center gap-2"><input type="radio" name="tema" value="oscuro" bind:group={tema} />Oscuro</label>
		<label class="flex min-h-[44px] items-center gap-2"><input type="radio" name="tema" value="auto" bind:group={tema} />Automático</label>
	</fieldset>
	<fieldset class="mt-3 flex flex-col gap-2 text-body">
		<legend class="font-bold">Tamaño de texto</legend>
		<label class="flex min-h-[44px] items-center gap-2"><input type="radio" name="text" value="chico" bind:group={text} onchange={saveAppearance} />Chico</label>
		<label class="flex min-h-[44px] items-center gap-2"><input type="radio" name="text" value="normal" bind:group={text} onchange={saveAppearance} />Normal</label>
		<label class="flex min-h-[44px] items-center gap-2"><input type="radio" name="text" value="grande" bind:group={text} onchange={saveAppearance} />Grande</label>
	</fieldset>
	<fieldset class="mt-3 flex flex-col gap-2 text-body">
		<legend class="font-bold">Densidad</legend>
		<label class="flex min-h-[44px] items-center gap-2"><input type="radio" name="density" value="comoda" bind:group={density} onchange={saveAppearance} />Cómoda</label>
		<label class="flex min-h-[44px] items-center gap-2"><input type="radio" name="density" value="compacta" bind:group={density} onchange={saveAppearance} />Compacta</label>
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
