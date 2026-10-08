<!--
TYPE: Functional
ROLE: Thesis defense console: hero diagram + two generous detail panels + drawer for secondary.
RESPONSIBILITY: Single reusable component; stepper with icons; no page scroll, no cramped columns.
-->
<script lang="ts">
	/**
	 * @component ThesisConsole
	 * @description Héroe con el flujo a lo ancho, abajo el paso en grande: vivo a la izquierda, código y sonda a la derecha.
	 */
	import { BASE_URL } from '$lib/core/http';
	import { MODULES, type Flow } from '$lib/features/system/data';
	import { fetchSource, type LiveEndpoint } from '$lib/features/system/api-viva';
	import FlowDiagram from '$lib/features/system/FlowDiagram.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import LoginPage from '../../../routes/login/+page.svelte';
	import { PostForm } from '$lib/features/posts';
	import { FeedCard, FollowButton } from '$lib/features/world';
	import type { Post } from '$lib/domain/post';

	type Props = { flow: Flow; endpoints: LiveEndpoint[] };
	let { flow, endpoints }: Props = $props();

	// Módulo dueño del flujo: nombre, tablas y pantallas como contexto.
	const mod = $derived(MODULES.find((m) => m.id === flow.moduleId) ?? MODULES[0]!);
	let picked = $state(0);
	let playing = $state(false);
	let openQa = $state<number | null>(0);
	let drawer = $state<'tribunal' | 'mapa' | null>(null);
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

	// Posta real para el componente vivo: la primera del feed.
	let realPost = $state<Post | null>(null);
	$effect(() => {
		if (step.live !== 'feedcard') return;
		realPost = null;
		fetch(`${BASE_URL}/feed?limit=1`, { credentials: 'include' })
			.then(async (r) => {
				const d = (await r.json()) as Post[] | { items?: Post[] };
				const list = Array.isArray(d) ? d : (d.items ?? []);
				if (list[0]) realPost = list[0];
			})
			.catch(() => {});
	});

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
	const noop = (): void => {};
	const shortName = (path: string): string => path.split('/').pop() ?? path;
</script>

<div class="relative flex h-full min-h-0 flex-col">
	<div class="flex flex-wrap items-center gap-x-3 gap-y-1">
		<span class="rounded-none bg-ink-900 px-3 py-1 text-body font-bold text-white">{mod.name}</span>
		<span class="truncate text-body text-ink-600">Guarda en: {(mod.tables.length > 0 ? mod.tables : ['—']).join(', ')}</span>
		<span class="ml-auto flex gap-2">
			<button
				class="rounded-none px-3 py-1 text-body {drawer === 'tribunal' ? 'bg-ink-900 text-white' : 'bg-ink-100 text-ink-700'}"
				onclick={() => (drawer = drawer === 'tribunal' ? null : 'tribunal')}
			>
				Tribunal ({flow.qa.length})
			</button>
			<button
				class="rounded-none px-3 py-1 text-body {drawer === 'mapa' ? 'bg-ink-900 text-white' : 'bg-ink-100 text-ink-700'}"
				onclick={() => (drawer = drawer === 'mapa' ? null : 'mapa')}
			>
				Mapa API ({endpoints.length})
			</button>
		</span>
	</div>
	<p class="mt-1 truncate text-body text-ink-700" title={flow.story}>{flow.story}</p>

	<section class="mt-1 h-60 shrink-0 rounded-none border border-ink-100 bg-white px-3 pt-1">
		<FlowDiagram steps={flow.steps} picked={picked} onPick={(i) => (picked = i)} />
	</section>
	<div class="flex shrink-0 items-center gap-2 py-2">
		<button
			class="rounded-none bg-ink-100 p-2 text-ink-700 disabled:opacity-40"
			disabled={picked === 0}
			onclick={back}
			aria-label="Paso anterior"
		>
			<Icon name="ChevronLeft" tamano={20} />
		</button>
		<button
			class="rounded-none bg-ink-900 p-2 text-white"
			onclick={() => (playing = !playing)}
			aria-label={playing ? 'Pausar recorrido' : 'Recorrido automático'}
		>
			<Icon name={playing ? 'Pause' : 'Play'} tamano={20} />
		</button>
		<button
			class="rounded-none bg-ink-100 p-2 text-ink-700 disabled:opacity-40"
			disabled={picked === flow.steps.length - 1}
			onclick={next}
			aria-label="Paso siguiente"
		>
			<Icon name="ChevronRight" tamano={20} />
		</button>
		<span class="text-caption text-ink-500">Paso {picked + 1} de {flow.steps.length}</span>
		<div class="h-1 min-w-16 flex-1 bg-ink-100">
			<div class="h-1 bg-ink-900 transition-all duration-500" style={`width: ${((picked + 1) / flow.steps.length) * 100}%`}></div>
		</div>
		<p class="truncate font-display text-body font-bold text-ink-900">Veredicto: {flow.verdict}</p>
	</div>

	<div class="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-2">
		<section class="min-h-0 overflow-auto rounded-none border border-ink-900 bg-white p-4">
			<p class="text-caption uppercase tracking-widest text-ink-400">En vivo · {step.part}</p>
			<p class="mt-1 text-body-lg text-ink-900">{step.does}</p>
			<p class="mt-1 text-body text-ink-700"><span class="font-bold">Por qué así:</span> {step.why}</p>
			{#if step.fail}
				<p class="mt-1 text-body font-bold text-red-600">{step.fail.label}: {step.fail.note}</p>
			{/if}
			<div class="mt-3 border-t border-ink-100 pt-3">
				{#if step.live === 'login'}
					<LoginPage />
				{:else if step.live === 'postform'}
					<PostForm onCreated={noop} onCancel={noop} />
				{:else if step.live === 'feedcard'}
					{#if realPost}
						<FeedCard post={realPost} />
					{:else}
						<p class="text-body text-ink-400">Trayendo una posta real del feed…</p>
					{/if}
				{:else if step.live === 'follow'}
					<FollowButton username="posta" />
				{:else}
					<p class="font-mono text-body text-ink-500">{shortName(step.file)}</p>
				{/if}
			</div>
		</section>

		<section class="flex min-h-0 flex-col rounded-none border border-ink-100 bg-white p-4">
			<div class="flex shrink-0 flex-wrap items-baseline gap-x-3">
				<p class="font-bold text-body-lg text-ink-900">{step.part}</p>
				<span class="font-mono text-caption text-ink-400">{shortName(step.file)}</span>
				{#if step.probe}
					<span class="font-mono text-body text-ink-900">{step.probe.method} {step.probe.path}</span>
					<button
						class="rounded-none bg-ink-900 px-4 py-1.5 text-body font-bold text-white disabled:opacity-40"
						disabled={probeBusy}
						onclick={() => runProbe(step.probe!.method, step.probe!.path)}
					>
						{probeBusy ? 'Ejecutando…' : 'Ejecutar'}
					</button>
				{:else}
					<span class="text-body text-ink-500">Lógica interna: se lee abajo.</span>
				{/if}
			</div>
			{#if probeOut}
				<div class="mt-2 shrink-0">
					<p class="font-mono text-body font-bold {probeOut.status >= 200 && probeOut.status < 300 ? 'text-ink-900' : 'text-red-600'}">
						{probeOut.status} · {probeOut.ms} ms
					</p>
					<pre class="mt-1 max-h-28 overflow-auto bg-ink-900 p-2 font-mono text-caption leading-relaxed text-white">{probeOut.body}</pre>
				</div>
			{/if}
			<div class="mt-2 min-h-0 flex-1 overflow-auto border-t border-ink-100 pt-2">
				{#if codeFail}
					<p class="text-body text-red-600">Sin backend dev: el código vivo necesita :8081.</p>
				{:else if !code}
					<p class="text-body text-ink-400">Leyendo…</p>
				{:else}
					<pre class="font-mono text-caption leading-relaxed"><code>{#each rows as line}<span
									class="block {isMark(line) ? 'bg-amber-50 font-bold text-ink-900' : 'text-ink-600'}">{line === '' ? ' ' : line}</span
								>{/each}</code></pre>
				{/if}
			</div>
		</section>
	</div>

	{#if drawer}
		<aside class="absolute inset-y-0 right-0 flex w-96 max-w-full flex-col border border-ink-900 bg-white p-4 shadow-xl">
			<div class="flex items-center">
				<p class="font-bold text-body-lg text-ink-900">{drawer === 'tribunal' ? 'Lo que va a preguntar el tribunal' : `Mapa API · ${flow.tag}`}</p>
				<button
					class="ml-auto rounded-none bg-ink-100 p-2 text-ink-700"
					onclick={() => (drawer = null)}
					aria-label="Cerrar panel"
				>
					<Icon name="X" tamano={20} />
				</button>
			</div>
			<div class="mt-2 min-h-0 flex-1 overflow-auto">
				{#if drawer === 'tribunal'}
					<ul class="space-y-2">
						{#each flow.qa as item, i}
							<li class="border border-ink-100">
								<button class="w-full px-3 py-2 text-left font-bold text-body text-ink-900" onclick={() => (openQa = openQa === i ? null : i)}>
									{item.q}
								</button>
								{#if openQa === i}
									<p class="px-3 pb-3 text-body text-ink-700">{item.a}</p>
								{/if}
							</li>
						{/each}
					</ul>
				{:else}
					<ul class="space-y-1">
						{#each endpoints as e}
							<li>
								<button class="flex w-full items-baseline gap-2 text-left" onclick={() => runProbe(e.method, e.path)}>
									<span class="w-12 shrink-0 font-mono text-caption font-bold text-ink-500">{e.method}</span>
									<code class="min-w-0 flex-1 truncate font-mono text-caption text-ink-800">{e.path}</code>
								</button>
							</li>
						{/each}
					</ul>
					<p class="mt-2 text-caption text-ink-400">Tocar un endpoint lo ejecuta como sonda.</p>
					{#if probeOut}
						<p class="mt-2 font-mono text-body font-bold {probeOut.status >= 200 && probeOut.status < 300 ? 'text-ink-900' : 'text-red-600'}">
							{probeOut.status} · {probeOut.ms} ms
						</p>
						<pre class="mt-1 max-h-48 overflow-auto bg-ink-900 p-2 font-mono text-caption leading-relaxed text-white">{probeOut.body}</pre>
					{/if}
				{/if}
			</div>
		</aside>
	{/if}
</div>
