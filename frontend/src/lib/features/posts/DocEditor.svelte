<!--
TYPE: Functional
ROLE: Editor del documento por bloques (pieza 1 del creador)
RESPONSIBILITY: Agregar, editar, reordenar y removeBlock bloques DocBlock
MAIN OPERATION: bind:doc; tira de iconos agrega bloques; cada bloque edita inline
-->
<script lang="ts">
	/**
	 * @component DocEditor
	 * @description Edita el `doc` de la posta como lista de bloques. Los
	 * botones de agregado son solo icono (el label va en `title`).
	 * Sin ubicación: el documento público nunca lleva lugar.
	 */
	import type { DocBlock } from '$lib/domain/doc';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import Textarea from '$lib/design-system/primitives/Textarea.svelte';

	type Props = {
		doc: DocBlock[];
	};

	let { doc = $bindable([]) }: Props = $props();

	/** Fábrica de bloques vacíos por tipo. */
	const newId = (): string =>
		typeof crypto !== 'undefined' && 'randomUUID' in crypto
			? crypto.randomUUID()
			: `b${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;

	const addBlock = (type: DocBlock['type']) => {
		const id = newId();
		const base = { id, type } as DocBlock;
		switch (type) {
			case 'heading':
			case 'subheading':
			case 'quote':
				doc = [...doc, { ...base, data: { text: '' } } as DocBlock];
				break;
			case 'text':
				doc = [...doc, { ...base, data: { spans: [{ text: '' }] } } as DocBlock];
				break;
			case 'list':
				doc = [...doc, { ...base, data: { ordered: false, items: [''] } } as DocBlock];
				break;
			case 'divider':
				doc = [...doc, { ...base, data: {} } as DocBlock];
				break;
			case 'table':
				doc = [...doc, { ...base, data: { rows: [['', '']] } } as DocBlock];
				break;
			case 'image':
				doc = [...doc, { ...base, data: { url: '' } } as DocBlock];
				break;
			case 'video':
				doc = [...doc, { ...base, data: { url: '' } } as DocBlock];
				break;
			case 'file':
				doc = [...doc, { ...base, data: { url: '', name: '' } } as DocBlock];
				break;
			case 'audio':
				doc = [...doc, { ...base, data: { url: '' } } as DocBlock];
				break;
			case 'date':
				doc = [...doc, { ...base, data: { at: '', label: '' } } as DocBlock];
				break;
			default:
				break;
		}
	}

	const removeBlock = (id: string) => {
		doc = doc.filter((b) => b.id !== id);
	}

	const moveBlock = (id: string, delta: -1 | 1) => {
		const i = doc.findIndex((b) => b.id === id);
		const j = i + delta;
		if (i < 0 || j < 0 || j >= doc.length) return;
		const next = [...doc];
		const [b] = next.splice(i, 1);
		next.splice(j, 0, b!);
		doc = next;
	}

	/** Texto plano de un bloque de texto (un solo span en el editor). */
	const textOf = (b: DocBlock): string =>
		b.type === 'text' ? (b.data.spans.map((s) => s.text).join('') ?? '') : '';

	const setText = (b: DocBlock, v: string) => {
		if (b.type !== 'text') return;
		const primero = b.data.spans[0] ?? { text: '' };
		b.data.spans = [{ ...primero, text: v }];
		doc = [...doc];
	}

	const setFormat = (b: DocBlock, key: 'bold' | 'italic') => {
		if (b.type !== 'text') return;
		const on = !b.data.spans.some((s) => s[key]);
		b.data.spans = b.data.spans.map((s) => ({ ...s, [key]: on }));
		doc = [...doc];
	}

	const formatOn = (b: DocBlock, key: 'bold' | 'italic'): boolean =>
		b.type === 'text' && b.data.spans.some((s) => s[key] === true);

	const linesOf = (b: DocBlock): string =>
		b.type === 'list' ? b.data.items.join('\n') : '';

	const setLines = (b: DocBlock, v: string) => {
		if (b.type !== 'list') return;
		b.data.items = v.split('\n');
		doc = [...doc];
	}

	const tableOf = (b: DocBlock): string =>
		b.type === 'table' ? b.data.rows.map((r) => r.join(' | ')).join('\n') : '';

	const setTable = (b: DocBlock, v: string) => {
		if (b.type !== 'table') return;
		b.data.rows = v.split('\n').map((l) => l.split('|').map((c) => c.trim()));
		doc = [...doc];
	}

	const refresh = () => {
		doc = [...doc];
	}
</script>

<div class="space-y-3">
	<!-- Tira de agregado: solo iconos, el label vive en el title. -->
	<div class="flex flex-wrap gap-1 border border-ink-200 bg-paper p-2" role="toolbar" aria-label="Agregar bloque">
		{#each [
			{ t: 'heading', icon: 'Heading', label: 'Título' },
			{ t: 'subheading', icon: 'Heading', label: 'Subtítulo' },
			{ t: 'text', icon: 'FileText', label: 'Texto' },
			{ t: 'list', icon: 'List', label: 'Lista' },
			{ t: 'quote', icon: 'Quote', label: 'Cita' },
			{ t: 'divider', icon: 'Minus', label: 'División' },
			{ t: 'table', icon: 'Table', label: 'Tabla' },
			{ t: 'image', icon: 'Image', label: 'Imagen' },
			{ t: 'video', icon: 'Video', label: 'Video' },
			{ t: 'file', icon: 'Paperclip', label: 'Archivo' },
			{ t: 'audio', icon: 'Music', label: 'Audio' },
			{ t: 'date', icon: 'CalendarDays', label: 'Fecha' }
		] as b}
			<button
				type="button"
				title={b.label}
				aria-label="Agregar {b.label.toLowerCase()}"
				onclick={() => addBlock(b.t as DocBlock['type'])}
				class="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center text-ink-700 hover:bg-ink-100 hover:text-ink-900"
			>
				<Icon name={b.icon as 'Heading'} tamano={20} decorativo />
			</button>
		{/each}
	</div>

	{#if doc.length === 0}
		<p class="border border-dashed border-ink-300 px-3 py-6 text-center text-body text-ink-500">
			Empezá con un título, un texto o una foto.
		</p>
	{/if}

	{#each doc as b, i (b.id)}
		<div class="border border-ink-200 bg-paper p-2">
			<div class="mb-1 flex items-center justify-end gap-1">
				<button type="button" title="Subir" aria-label="Subir bloque" disabled={i === 0} onclick={() => moveBlock(b.id, -1)} class="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center text-ink-500 hover:text-ink-900 disabled:opacity-30">
					<Icon name="ChevronUp" tamano={16} decorativo />
				</button>
				<button type="button" title="Bajar" aria-label="Bajar bloque" disabled={i === doc.length - 1} onclick={() => moveBlock(b.id, 1)} class="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center text-ink-500 hover:text-ink-900 disabled:opacity-30">
					<Icon name="ChevronDown" tamano={16} decorativo />
				</button>
				<button type="button" title="Quitar" aria-label="Quitar bloque" onclick={() => removeBlock(b.id)} class="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center text-ink-500 hover:text-ink-900">
					<Icon name="Trash" tamano={16} decorativo />
				</button>
			</div>

			{#if b.type === 'heading'}
				<Input label="Título" value={b.data.text} oninput={(e) => { b.data.text = (e.currentTarget as HTMLInputElement | null)?.value ?? ''; refresh(); }} />
			{:else if b.type === 'subheading'}
				<Input label="Subtítulo" value={b.data.text} oninput={(e) => { b.data.text = (e.currentTarget as HTMLInputElement | null)?.value ?? ''; refresh(); }} />
			{:else if b.type === 'text'}
				<div class="mb-1 flex gap-1">
					<button type="button" title="Negrita" aria-label="Negrita" aria-pressed={formatOn(b, 'bold')} onclick={() => setFormat(b, 'bold')} class="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center font-bold {formatOn(b, 'bold') ? 'bg-ink-900 text-paper' : 'text-ink-700 hover:bg-ink-100'}">B</button>
					<button type="button" title="Cursiva" aria-label="Cursiva" aria-pressed={formatOn(b, 'italic')} onclick={() => setFormat(b, 'italic')} class="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center italic {formatOn(b, 'italic') ? 'bg-ink-900 text-paper' : 'text-ink-700 hover:bg-ink-100'}">I</button>
				</div>
				<Textarea label="Texto" value={textOf(b)} rows={3} oninput={(e) => setText(b, (e.currentTarget as HTMLTextAreaElement | null)?.value ?? '')} />
			{:else if b.type === 'list'}
				<label class="mb-1 inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-body text-ink-900">
					<input type="checkbox" checked={b.data.ordered} onchange={() => { (b as { data: { ordered: boolean } }).data.ordered = !(b as { data: { ordered: boolean } }).data.ordered; refresh(); }} class="h-5 w-5 accent-ink-900" />
					Numerada
				</label>
				<Textarea label="Lista (una por línea)" value={linesOf(b)} rows={3} oninput={(e) => setLines(b, (e.currentTarget as HTMLTextAreaElement | null)?.value ?? '')} />
			{:else if b.type === 'quote'}
				<Textarea label="Cita" value={b.data.text} rows={2} oninput={(e) => { b.data.text = (e.currentTarget as HTMLTextAreaElement | null)?.value ?? ''; refresh(); }} />
			{:else if b.type === 'divider'}
				<hr class="border-ink-300" />
			{:else if b.type === 'table'}
				<Textarea label="Tabla (celdas con |)" value={tableOf(b)} rows={3} oninput={(e) => setTable(b, (e.currentTarget as HTMLTextAreaElement | null)?.value ?? '')} />
			{:else if b.type === 'image' || b.type === 'video' || b.type === 'file' || b.type === 'audio'}
				<Input label="Enlace" value={b.data.url} type="url" inputmode="url" oninput={(e) => { b.data.url = (e.currentTarget as HTMLInputElement | null)?.value ?? ''; refresh(); }} />
				{#if b.type === 'file'}
					<Input label="Nombre" value={b.data.name ?? ''} oninput={(e) => { (b as { data: { name?: string } }).data.name = (e.currentTarget as HTMLInputElement | null)?.value ?? ''; refresh(); }} />
				{/if}
			{:else if b.type === 'date'}
				<Input label="Etiqueta" value={b.data.label ?? ''} oninput={(e) => { (b as { data: { label?: string } }).data.label = (e.currentTarget as HTMLInputElement | null)?.value ?? ''; refresh(); }} />
				<Input label="Fecha" value={b.data.at} type="date" oninput={(e) => { (b as { data: { at: string } }).data.at = (e.currentTarget as HTMLInputElement | null)?.value ?? ''; refresh(); }} />
			{/if}
		</div>
	{/each}
</div>
