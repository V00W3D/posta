<!--
TYPE: Functional
ROLE: Thesis console: flow diagram on top, live component plus automated step test below.
RESPONSIBILITY: One reusable component; arrows and Space drive the tour; click any live part to name it.
-->
<script lang="ts">
	/**
	 * @component ThesisConsole
	 * @description Arriba el diagrama, abajo el paso en grande: componente vivo a la izquierda, test real a la derecha.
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

	type Props = { flow: Flow; endpoints: LiveEndpoint[]; start: number; onStep: (i: number) => void };
	let { flow, endpoints, start, onStep }: Props = $props();

	// Módulo dueño del flujo: nombre, tablas y pantallas como contexto.
	const mod = $derived(MODULES.find((m) => m.id === flow.moduleId) ?? MODULES[0]!);
	let picked = $state(start);
	let playing = $state(false);
	let openQa = $state<number | null>(0);
	let drawer = $state<'tribunal' | 'mapa' | null>(null);
	const step = $derived(flow.steps[picked] ?? flow.steps[0]!);

	// Inspector: tocar cualquier parte viva abre un globo con su nombre; fuera lo cierra.
	let inspect = $state(false);
	let balloon = $state<{ x: number; y: number; name: string; tag: string } | null>(null);
	let liveBox: HTMLDivElement | null = $state(null);
	const openBalloon = (e: MouseEvent): void => {
		if (!inspect || !liveBox) return;
		e.stopPropagation();
		const box = liveBox.getBoundingClientRect();
		const el = e.target as HTMLElement;
		const host = el.closest('[data-inspect]');
		balloon = {
			x: e.clientX - box.left,
			y: e.clientY - box.top,
			name: host ? (host.getAttribute('data-inspect') ?? 'vista') : 'vista',
			tag: el.tagName.toLowerCase()
		};
	};
	const closeBalloon = (e: MouseEvent): void => {
		if ((e.target as HTMLElement).closest('.balloon')) return;
		balloon = null;
	};

	// Espacio = pausa/seguir, flechas = paso atrás/adelante (salvo escribiendo en un campo).
	const onKeys = (e: KeyboardEvent): void => {
		if (e.code !== 'Space' && e.code !== 'ArrowRight' && e.code !== 'ArrowLeft') return;
		const t = e.target as HTMLElement | null;
		if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
		e.preventDefault();
		if (e.code === 'Space') playing = !playing;
		else if (e.code === 'ArrowRight' && picked < flow.steps.length - 1) go(picked + 1);
		else if (e.code === 'ArrowLeft' && picked > 0) go(picked - 1);
	};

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

	// Test del paso: corre solo al llegar, muestra latencia, código, entrada y salida.
	type Run = { status: number; ms: number; input: string; body: string };
	let run = $state<Run | null>(null);
	let running = $state(false);
	const resolveId = async (): Promise<string> => {
		const r = await fetch(`${BASE_URL}/postas?limit=1`, { credentials: 'include' });
		const d = (await r.json()) as unknown;
		const list = Array.isArray(d) ? d : (d as { items?: unknown[] }).items ?? [];
		const first = list[0] as { id?: string | number } | undefined;
		return String(first?.id ?? '');
	};
	const runProbe = async (method: string, path: string): Promise<void> => {
		running = true;
		run = null;
		const startMs = Date.now();
		try {
			const target = path.includes('{id}') ? path.replace('{id}', await resolveId()) : path;
			const sent = method === 'GET' ? '(sin cuerpo)' : '{}';
			const r = await fetch(`${BASE_URL}${target}`, {
				method,
				credentials: 'include',
				headers: { 'Content-Type': 'application/json' },
				...(method === 'GET' ? {} : { body: '{}' })
			});
			const text = await r.text();
			run = { status: r.status, ms: Date.now() - startMs, input: `${method} ${target} · ${sent}`, body: text.slice(0, 800) };
		} catch {
			run = { status: 0, ms: Date.now() - startMs, input: `${method} ${path}`, body: 'Sin backend dev en :8081.' };
		}
		running = false;
	};
	// Al entrar al paso, su test corre solo.
	$effect(() => {
		const p = step.probe;
		if (p) void runProbe(p.method, p.path);
	});

	// Recorrido automático: avanza solo, se puede pausar y retomar.
	$effect(() => {
		if (!playing) return;
		const timer = setInterval(() => {
			if (picked < flow.steps.length - 1) {
				picked += 1;
				onStep(picked);
			} else playing = false;
		}, 5000);
		return () => clearInterval(timer);
	});
	const go = (i: number): void => {
		playing = false;
		picked = i;
		onStep(i);
	};
	const noop = (): void => {};
	const shortName = (path: string): string => path.split('/').pop() ?? path;
	const okRun = (r: Run): boolean => r.status >= 200 && r.status < 300;
</script>

<svelte:window onkeydown={onKeys} onclick={closeBalloon} />

<div class="relative flex h-full min-h-0 flex-col">
	<div class="flex flex-wrap items-center gap-x-3 gap-y-1">
		<span class="rounded-none bg-ink-900 px-3 py-1 text-body font-bold text-white">{mod.name}</span>
		<span class="truncate text-body text-ink-600" title={`Pantallas: ${mod.screens.join(', ')}`}>Guarda en: {(mod.tables.length > 0 ? mod.tables : ['—']).join(', ')}</span>
		<span class="ml-auto flex gap-2">
			<button
				class="rounded-none px-3 py-1 text-body {inspect ? 'bg-ink-900 text-white' : 'bg-ink-100 text-ink-700'}"
				onclick={() => {
					inspect = !inspect;
					balloon = null;
				}}
			>
				Inspeccionar
			</button>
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

	<section class="mt-1 h-36 shrink-0 rounded-none border border-ink-100 bg-white px-3 pt-1">
		<FlowDiagram steps={flow.steps} picked={picked} onPick={(i) => go(i)} compact />
	</section>
	<div class="flex shrink-0 items-center gap-2 py-2">
		<button
			class="rounded-none bg-ink-100 p-2 text-ink-700 disabled:opacity-40"
			disabled={picked === 0}
			onclick={() => go(picked - 1)}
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
			onclick={() => go(picked + 1)}
			aria-label="Paso siguiente"
		>
			<Icon name="ChevronRight" tamano={20} />
		</button>
		<span class="text-caption text-ink-500">Paso {picked + 1} de {flow.steps.length} · espacio = pausa</span>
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
			<div
				class="relative mt-3 border-t border-ink-100 pt-3 {inspect ? 'outline-2 outline-offset-2 outline-ink-900' : ''}"
				bind:this={liveBox}
				onclick={openBalloon}
				data-livezone="1"
			>
				{#if step.live === 'login'}
					<div data-inspect="LoginPage"><LoginPage /></div>
				{:else if step.live === 'postform'}
					<div data-inspect="PostForm"><PostForm onCreated={noop} onCancel={noop} /></div>
				{:else if step.live === 'feedcard'}
					<div data-inspect="FeedCard">
						{#if realPost}
							<FeedCard post={realPost} />
						{:else}
							<p class="text-body text-ink-400">Trayendo una posta real del feed…</p>
						{/if}
					</div>
				{:else if step.live === 'follow'}
					<div data-inspect="FollowButton"><FollowButton username="posta" /></div>
				{:else}
					<p class="font-mono text-body text-ink-500">{shortName(step.file)}</p>
				{/if}
				{#if balloon}
					<div
						class="balloon absolute z-flotante w-64 border border-ink-900 bg-white p-3 shadow-xl"
						style={`left: ${Math.min(balloon.x, 320)}px; top: ${balloon.y}px`}
					>
						<p class="font-bold text-body-lg text-ink-900">{balloon.name}</p>
						<p class="font-mono text-caption text-ink-500">&lt;{balloon.tag}&gt; · {shortName(step.file)}</p>
						<p class="mt-1 text-caption text-ink-400">Clic afuera para cerrar.</p>
					</div>
				{/if}
			</div>
		</section>

		<section class="flex min-h-0 flex-col rounded-none border border-ink-100 bg-white p-4">
			<div class="flex shrink-0 flex-wrap items-baseline gap-x-3">
				<p class="font-bold text-body-lg text-ink-900">Test · {step.part}</p>
				<span class="font-mono text-caption text-ink-400">{shortName(step.file)}</span>
			</div>
			{#if step.probe}
				<p class="mt-1 font-mono text-body text-ink-900">{step.probe.method} {step.probe.path}</p>
			{/if}
			{#if running}
				<p class="mt-1 animate-pulse text-body font-bold text-ink-900">Ejecutando contra :8081…</p>
			{:else if run}
				<p class="mt-1 font-mono text-body font-bold {okRun(run) ? 'text-ink-900' : 'text-red-600'}">
					{run.status} · {run.ms} ms
				</p>
				<p class="mt-1 text-caption text-ink-500">Entrada</p>
				<pre class="max-h-16 overflow-auto bg-ink-100 p-2 font-mono text-caption text-ink-900">{run.input}</pre>
				<p class="mt-1 text-caption text-ink-500">Salida</p>
				<pre class="max-h-28 overflow-auto bg-ink-900 p-2 font-mono text-caption leading-relaxed text-white">{run.body}</pre>
			{:else if step.probe}
				<button
					class="mt-1 w-fit rounded-none bg-ink-900 px-4 py-1.5 text-body font-bold text-white"
					onclick={() => runProbe(step.probe!.method, step.probe!.path)}
				>
					Ejecutar
				</button>
			{:else}
				<p class="mt-1 text-body text-ink-500">Lógica interna: se lee abajo.</p>
			{/if}
			<p class="mt-2 shrink-0 text-caption text-ink-500">Líneas que se ejecutan</p>
			<div class="mt-1 min-h-0 flex-1 overflow-auto border-t border-ink-100 pt-2">
				{#if codeFail}
					<p class="text-body text-red-600">Sin backend dev: el código vivo necesita :8081.</p>
				{:else if !code}
					<p class="text-body text-ink-400">Leyendo…</p>
				{:else}
					<pre class="font-mono text-caption leading-relaxed"><code>{#each rows as line}<span
									class="block {isMark(line) ? (running ? 'exec-line bg-amber-50 font-bold text-ink-900' : 'bg-amber-50 font-bold text-ink-900') : 'text-ink-600'}">{line === '' ? ' ' : line}</span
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
					{#if run}
						<p class="mt-2 font-mono text-body font-bold {okRun(run) ? 'text-ink-900' : 'text-red-600'}">
							{run.status} · {run.ms} ms
						</p>
						<pre class="mt-1 max-h-48 overflow-auto bg-ink-900 p-2 font-mono text-caption leading-relaxed text-white">{run.body}</pre>
					{/if}
				{/if}
			</div>
		</aside>
	{/if}
</div>

<style>
	.exec-line {
		animation: execpulse 0.9s ease-in-out infinite;
	}
	@keyframes execpulse {
		50% {
			opacity: 0.55;
		}
	}
</style>
