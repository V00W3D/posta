<script lang="ts">
	/**
	 * @component AparienciaAjustes
	 * @description Sección Apariencia de /ajustes: tema y reducir movimiento, preferencia local.
	 */
	import { browser } from '$app/environment';

	type Tema = 'claro' | 'oscuro' | 'auto';

	let tema = $state<Tema>('claro');
	let reducir = $state(false);
	let listo = $state(false);

	// Propósito: lee la preferencia local una vez; si falla, queda el default claro.
	// Efecto: aplica data-tema y persiste cada cambio.
	$effect(() => {
		if (!browser || listo) return;
		listo = true;
		const t = localStorage.getItem('posta-tema');
		if (t === 'oscuro' || t === 'auto' || t === 'claro') tema = t;
		reducir = localStorage.getItem('posta-movimiento') === 'reducido';
	});

	$effect(() => {
		if (!browser || !listo) return;
		localStorage.setItem('posta-tema', tema);
		localStorage.setItem('posta-movimiento', reducir ? 'reducido' : 'completo');
		document.documentElement.dataset.tema = tema;
	});
</script>

<section class="rounded-md border border-ink-300 bg-paper-raised p-5" aria-label="Apariencia">
	<h2 class="font-display text-lg font-bold text-ink-900">Apariencia</h2>
	<fieldset class="mt-3 flex flex-col gap-2 text-body">
		<legend class="font-bold">Tema</legend>
		<label class="flex items-center gap-2"><input type="radio" name="tema" value="claro" bind:group={tema} />Claro</label>
		<label class="flex items-center gap-2"><input type="radio" name="tema" value="oscuro" bind:group={tema} />Oscuro</label>
		<label class="flex items-center gap-2"><input type="radio" name="tema" value="auto" bind:group={tema} />Automático</label>
	</fieldset>
	<label class="mt-3 flex items-center gap-2 text-body">
		<input type="checkbox" role="switch" aria-checked={reducir} bind:checked={reducir} />
		Reducir movimiento
	</label>
	<p class="mt-2 text-caption text-ink-600">Se guarda en este dispositivo.</p>
</section>
