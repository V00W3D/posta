<!--
TYPE: Functional
ROLE: Consola del flujo: diagrama + código + laboratorio en una sola vista.
RESPONSIBILITY: Stepper atrás/auto/siguiente, código con marcas, sondas reales, endpoints del tag.
-->
<script lang="ts">
	/**
	 * @component ConsoleView
	 * @description Un flujo entero en una pantalla: se ve, se lee y se prueba paso a paso.
	 */
	import { BASE_URL } from '$lib/core/http';
	import { MODULES, type Flow } from '$lib/features/system/data';
	import type { LiveEndpoint } from '$lib/features/system/api-viva';
	import { fetchSource } from '$lib/features/system/api-viva';
	import FlowDiagram from '$lib/features/system/FlowDiagram.svelte';

	type Props = { flow: Flow; endpoints: LiveEndpoint[] };
	let { flow, endpoints }: Props = $props();

	// Módulo dueño del flujo: nombre, tablas y pantallas como contexto.
	const mod = $derived(MODULES.find((m) => m.id === flow.moduleId) ?? MODULES[0]!);
	let picked = $state(0);
	let playing = $state(false);
	let openQa = $state<number | null>(0);
	const step = $derived(flow.steps[picked] ?? flow.steps[0]!);

	// Código del paso actual con sus líneas marcadas.
	let code = $state<{ lines: number; content: string } | null>(null);
	let codeFail = $state(false);
	$effect(() => {
		const file = step.file;
		code = null;
		codeFail = false;
		fetchSource(file).then(
			(c) => (code = c),
			() => (codeFail = true)
		);
	});
	const rows = $derived(code?.content.split('\n') ?? []);
	const isMark = (line: string): boolean => (step.marks ?? []).some((m) => line.includes(m));

	// Sonda: request real contra el backend dev, {id} sale del feed.
	let probeOut = $state<{ status: number; ms: number; body: string } | null>(null);
	let probeBusy = $state(false);
	const resolveId = async (): Promise<string> => {
		const r = await fetch(`${BASE_URL}/postas?limit=1`, { credentials: 'include' });
		const d = (await r.json()) as unknown;
		const list = Array.isArray(d) ? d : (d as { items?: unknown[] }).items ?? [];
		const first = list[0] as { id?: string | number } | undefined;
		return String(first?.id ?? '');
	};
	const runProbe = async (method: string, path: string): Promise<void> => {
		probeBusy = true;
		probeOut = null;
		const start = Date.now();
		try {
			const target = path.includes('{id}') ? path.replace('{id}', await resolveId()) : path;
			const r = await fetch(`${BASE_URL}${target}`, {
				method,
				credentials: 'include',
				headers: { 'Content-Type': 'application/json' },
				...(method === 'GET' ? {} : { body: '{}' })
			});
			const text = await r.text();
			probeOut = { status: r.status, ms: Date.now() - start, body: text.slice(0, 800) };
		} catch {
			probeOut = { status: 0, ms: Date.now() - start, body: 'Sin backend dev en :8081.' };
		}
		probeBusy = false;
	};

	// Recorrido automático: avanza solo, se puede pausar y retomar.
	$effect(() => {
		if (!playing) return;
		const timer = setInterval(() => {
			if (picked < flow.steps.length - 1) picked += 1;
			else playing = false;
		}, 4000);
		return () => clearInterval(timer);
	});
	const back = (): void => {
		playing = false;
		if (picked > 0) picked -= 1;
	};
	const next = (): void => {
		playing = false;
		if (picked < flow.steps.length - 1) picked += 1;
	};
	const shortName = (path: string): string => path.split('/').pop() ?? path;
</script>

<div class="mt-4 flex flex-wrap items-center gap-2">
	<span class="rounded-none bg-ink-900 px-3 py-1 text-body font-bold text-white">{mod.name}</span>
	<span class="text-body text-ink-600">Guarda en: {(mod.tables.length > 0 ? mod.tables : ['—']).join(', ')}</span>
	<span class="text-body text-ink-600">Se ve en: {mod.screens.join(', ')}</span>
</div>

<p class="mt-4 max-w-2xl text-body-lg text-ink-700">{flow.story}</p>
<p class="mt-1 max-w-2xl font-display text-body font-bold text-ink-900">Veredicto: {flow.verdict}</p>

<div class="mt-4 max-w-4xl rounded-none border border-ink-100 bg-white p-4">
	<FlowDiagram steps={flow.steps} picked={picked} onPick={(i) => (picked = i)} />
	<div class="mt-2 flex flex-wrap items-center gap-2">
		<button class="rounded-none bg-ink-100 px-4 py-1.5 text-body text-ink-700" disabled={picked === 0} onclick={back}>
			Atrás
		</button>
		<button class="rounded-none bg-ink-900 px-4 py-1.5 text-body font-bold text-white" onclick={() => (playing = !playing)}>
			{playing ? 'Pausar' : 'Auto'}
		</button>
		<button
			class="rounded-none bg-ink-100 px-4 py-1.5 text-body text-ink-700"
			disabled={picked === flow.steps.length - 1}
			onclick={next}
		>
			Siguiente
		</button>
		<span class="text-caption text-ink-500">Paso {picked + 1} de {flow.steps.length}</span>
		<div class="h-1 min-w-24 flex-1 bg-ink-100">
			<div class="h-1 bg-ink-900" style={`width: ${((picked + 1) / flow.steps.length) * 100}%`}></div>
		</div>
	</div>
</div>

<div class="mt-4 grid max-w-4xl gap-4 lg:grid-cols-2">
	<article class="min-w-0 rounded-none border border-ink-100 bg-white">
		<div class="flex flex-wrap items-baseline gap-x-3 border-b border-ink-100 px-4 py-2">
			<p class="font-bold text-body text-ink-900">{step.part}</p>
			<span class="font-mono text-caption text-ink-400">{shortName(step.file)}</span>
		</div>
		<p class="px-4 pt-2 text-body text-ink-700">{step.does}</p>
		<p class="px-4 pt-1 text-body text-ink-700"><span class="font-bold">Por qué así: </span>{step.why}</p>
		{#if step.fail}
			<p class="px-4 pt-1 text-body text-red-600"><span class="font-bold">{step.fail.label}: </span>{step.fail.note}</p>
		{/if}
		{#if codeFail}
			<p class="px-4 py-2 text-body text-red-600">Sin backend dev: el código vivo necesita :8081.</p>
		{:else if !code}
			<p class="px-4 py-2 text-body text-ink-400">Leyendo {shortName(step.file)}…</p>
		{:else}
			<pre class="mt-2 max-h-80 overflow-auto px-4 pb-4 font-mono text-caption leading-relaxed"><code>{#each rows as line}<span
						class="block {isMark(line) ? 'bg-amber-50 font-bold text-ink-900' : 'text-ink-600'}">{line === '' ? ' ' : line}</span
					>{/each}</code></pre>
		{/if}
	</article>

	<div class="min-w-0">
		<div class="rounded-none border border-ink-900 bg-white p-4">
			<p class="text-caption uppercase tracking-widest text-ink-400">Laboratorio · request real</p>
			{#if step.probe}
				<p class="mt-2 font-mono text-body text-ink-900">{step.probe.method} {step.probe.path}</p>
				<button
					class="mt-2 rounded-none bg-ink-900 px-4 py-1.5 text-body font-bold text-white"
					disabled={probeBusy}
					onclick={() => runProbe(step.probe!.method, step.probe!.path)}
				>
					{probeBusy ? 'Ejecutando…' : 'Ejecutar'}
				</button>
			{:else}
				<p class="mt-2 text-body text-ink-600">Este paso es lógica interna: no se dispara por HTTP, se lee arriba.</p>
			{/if}
			{#if probeOut}
				<p class="mt-3 font-mono text-body font-bold {probeOut.status >= 200 && probeOut.status < 300 ? 'text-ink-900' : 'text-red-600'}">
					{probeOut.status} · {probeOut.ms} ms
				</p>
				<pre class="mt-1 max-h-48 overflow-auto bg-ink-900 p-3 font-mono text-caption leading-relaxed text-white">{probeOut.body}</pre>
			{/if}
		</div>
		<div class="mt-4 rounded-none border border-ink-100 bg-white p-4">
			<p class="text-caption uppercase tracking-widest text-ink-400">Mapa API · {flow.tag} ({endpoints.length})</p>
			<ul class="mt-2 max-h-48 space-y-1 overflow-auto">
				{#each endpoints as e}
					<li>
						<button
							class="flex w-full items-baseline gap-2 text-left"
							onclick={() => runProbe(e.method, e.path)}
						>
							<span class="w-12 shrink-0 font-mono text-caption font-bold text-ink-500">{e.method}</span>
							<code class="min-w-0 flex-1 truncate font-mono text-caption text-ink-800">{e.path}</code>
						</button>
					</li>
				{/each}
			</ul>
			<p class="mt-2 text-caption text-ink-400">Tocar un endpoint lo ejecuta como sonda.</p>
		</div>
	</div>
</div>

<div class="mt-4 max-w-4xl">
	<p class="text-caption uppercase tracking-widest text-ink-400">Lo que va a preguntar el tribunal</p>
	<ul class="mt-2 grid gap-2 md:grid-cols-2">
		{#each flow.qa as item, i}
			<li class="rounded-none border border-ink-100 bg-white">
				<button class="w-full px-4 py-2 text-left font-bold text-body text-ink-900" onclick={() => (openQa = openQa === i ? null : i)}>
					{item.q}
				</button>
				{#if openQa === i}
					<p class="px-4 pb-3 text-body text-ink-700">{item.a}</p>
				{/if}
			</li>
		{/each}
	</ul>
</div>
