<!-- Agnostic living blocks: poll/quiz, item, link. Appends to the post doc. -->
<script lang="ts">
	import { blockId } from '$lib/domain/post';
	import type { DocBlock } from '$lib/domain/doc';
	import { http } from '$lib/core/http';
	import { subirMedio } from '$lib/features/media';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import Select from '$lib/design-system/primitives/Select.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';

	type Props = {
		/** Living blocks added to the doc (bindable: edit preload writes here). */
		blocks?: DocBlock[];
	};
	let { blocks = $bindable([]) }: Props = $props();

	type Panel = 'poll' | 'item' | 'link' | null;
	let panel = $state<Panel>(null);

	// Poll draft.
	let question = $state('');
	let choices = $state<string[]>(['', '']);
	let allowMany = $state(false);
	let isQuiz = $state(false);
	let answer = $state('0');

	// Item draft.
	let itemTitle = $state('');
	let itemDesc = $state('');
	let itemPrice = $state('');
	let itemMoney = $state('');
	let itemPhoto = $state('');
	let uploadingPhoto = $state(false);

	// Link draft.
	let linkUrl = $state('');
	let linkFound = $state<{ title: string; image: string; site: string } | null>(null);
	let lookingUp = $state(false);
	let lookupFail = $state(false);

	const toggle = (p: Exclude<Panel, null>): void => {
		panel = panel === p ? null : p;
	};

	const resetPoll = (): void => {
		question = '';
		choices = ['', ''];
		allowMany = false;
		isQuiz = false;
		answer = '0';
	};

	/** Adds the poll draft as a block (quiz when an answer is marked). */
	const addPoll = (): void => {
		const clean = choices.map((c) => c.trim()).filter(Boolean);
		if (question.trim() === '' || clean.length < 2) return;
		blocks = [
			...blocks,
			{
				id: blockId(),
				type: 'poll',
				data: {
					question: question.trim(),
					options: clean,
					...(allowMany ? { multiple: true } : {}),
					...(isQuiz ? { correct: Math.min(Number(answer) || 0, clean.length - 1) } : {})
				}
			}
		];
		resetPoll();
		panel = null;
	};

	/** Adds the item draft as a block (price optional: not every item is for sale). */
	const addItem = (): void => {
		if (itemTitle.trim() === '') return;
		blocks = [
			...blocks,
			{
				id: blockId(),
				type: 'item',
				data: {
					title: itemTitle.trim(),
					...(itemDesc.trim() ? { description: itemDesc.trim() } : {}),
					...(itemPrice.trim() ? { price: itemPrice.trim() } : {}),
					...(itemMoney.trim() ? { currency: itemMoney.trim() } : {}),
					...(itemPhoto ? { photo: itemPhoto } : {})
				}
			}
		];
		itemTitle = '';
		itemDesc = '';
		itemPrice = '';
		itemMoney = '';
		itemPhoto = '';
		panel = null;
	};

	/** Uploads the item photo straight to media (independent from post photos). */
	const uploadItemPhoto = async (files: File[]): Promise<void> => {
		const first = files[0];
		if (!first) return;
		uploadingPhoto = true;
		try {
			const done = await subirMedio(first);
			itemPhoto = done.url;
		} catch {
			// Upload failed: the item can still be added without a photo.
		} finally {
			uploadingPhoto = false;
		}
	};

	/** Fetches the link card preview from the backend unfurler. */
	const lookupLink = async (): Promise<void> => {
		if (linkUrl.trim() === '' || lookingUp) return;
		lookingUp = true;
		lookupFail = false;
		linkFound = null;
		try {
			linkFound = await http.get<{ title: string; image: string; site: string }>(
				`/enlace/vista?url=${encodeURIComponent(linkUrl.trim())}`
			);
		} catch {
			lookupFail = true;
		} finally {
			lookingUp = false;
		}
	};

	/** Adds the previewed link as a block (snapshot: card survives link rot). */
	const addLink = (): void => {
		if (!linkFound) return;
		blocks = [
			...blocks,
			{
				id: blockId(),
				type: 'link',
				data: {
					url: linkUrl.trim(),
					title: linkFound.title,
					...(linkFound.image ? { image: linkFound.image } : {}),
					...(linkFound.site ? { site: linkFound.site } : {})
				}
			}
		];
		linkUrl = '';
		linkFound = null;
		panel = null;
	};

	const removeBlock = (id: string): void => {
		blocks = blocks.filter((b) => b.id !== id);
	};

	const summaryOf = (b: DocBlock): string => {
		const d = b.data as Record<string, unknown>;
		if (b.type === 'poll')
			return `${typeof d['correct'] === 'number' ? 'Quiz' : d['multiple'] === true ? 'Encuesta múltiple' : 'Encuesta'}: ${String(d['question'] ?? '')}`;
		if (b.type === 'item') return `Ítem: ${String(d['title'] ?? '')}`;
		return `Enlace: ${String(d['title'] ?? d['url'] ?? '')}`;
	};
</script>

<div class="flex flex-wrap gap-2" role="toolbar" aria-label="Agregar bloques">
	<button
		type="button"
		class="block-btn"
		class:on={panel === 'poll'}
		onclick={() => toggle('poll')}
		aria-expanded={panel === 'poll'}
	>
		<Icon name="ChartColumn" tamano={20} decorativo /> Encuesta
	</button>
	<button
		type="button"
		class="block-btn"
		class:on={panel === 'item'}
		onclick={() => toggle('item')}
		aria-expanded={panel === 'item'}
	>
		<Icon name="Tag" tamano={20} decorativo /> Ítem
	</button>
	<button
		type="button"
		class="block-btn"
		class:on={panel === 'link'}
		onclick={() => toggle('link')}
		aria-expanded={panel === 'link'}
	>
		<Icon name="Link2" tamano={20} decorativo /> Enlace
	</button>
</div>

{#if panel === 'poll'}
	<div class="block-panel">
		<Input label="Pregunta" bind:value={question} placeholder="Ej.: ¿Cuándo hacemos la juntada?" maxlength={280} />
		{#each choices as choice, i}
			<div class="flex items-center gap-2">
				<div class="flex-1">
					<Input label={`Opción ${i + 1}`} bind:value={choices[i]} placeholder="Ej.: Sábado" maxlength={120} />
				</div>
				{#if choices.length > 2}
					<button type="button" class="block-x" onclick={() => (choices = choices.filter((_, x) => x !== i))} aria-label={`Sacar opción ${i + 1}`}>
						<Icon name="X" tamano={20} decorativo />
					</button>
				{/if}
			</div>
		{/each}
		{#if choices.length < 8}
			<button type="button" class="block-add" onclick={() => (choices = [...choices, ''])}>+ Agregar opción</button>
		{/if}
		<label class="block-check">
			<input type="checkbox" bind:checked={allowMany} class="h-5 w-5 accent-ink-900" />
			Se puede elegir más de una
		</label>
		<label class="block-check">
			<input type="checkbox" bind:checked={isQuiz} class="h-5 w-5 accent-ink-900" />
			Es un quiz (una respuesta es la correcta)
		</label>
		{#if isQuiz}
			<Select
				label="Respuesta correcta"
				bind:value={answer}
				options={choices.map((c, i) => ({ value: String(i), label: c.trim() || `Opción ${i + 1}` }))}
			/>
		{/if}
		<Button variant="brand" onclick={addPoll} disabled={question.trim() === '' || choices.filter((c) => c.trim()).length < 2}>
			Agregar {isQuiz ? 'quiz' : 'encuesta'}
		</Button>
	</div>
{/if}

{#if panel === 'item'}
	<div class="block-panel">
		<Input label="Qué es" bind:value={itemTitle} placeholder="Ej.: Bicicleta playera" maxlength={120} />
		<Input label="Descripción (opcional)" bind:value={itemDesc} placeholder="Ej.: Poco uso, con luces" maxlength={500} />
		<div class="grid grid-cols-2 gap-2">
			<Input label="Precio (opcional)" bind:value={itemPrice} inputmode="decimal" placeholder="Ej.: 80000" maxlength={32} />
			<Input label="Moneda" bind:value={itemMoney} placeholder="Ej.: $" maxlength={8} />
		</div>
		{#if itemPhoto}
			<img src={itemPhoto} alt="Foto del ítem" class="h-24 w-24 object-cover" />
		{:else}
			<label class="block-add">
				+ Foto del ítem
				<input
					type="file"
					accept="image/jpeg,image/png,image/webp"
					class="sr-only"
					disabled={uploadingPhoto}
					onchange={(e) => void uploadItemPhoto([...((e.currentTarget as HTMLInputElement | null)?.files ?? [])])}
				/>
			</label>
			{#if uploadingPhoto}<p class="block-hint">Subiendo foto…</p>{/if}
		{/if}
		<Button variant="brand" onclick={addItem} disabled={itemTitle.trim() === ''}>Agregar ítem</Button>
	</div>
{/if}

{#if panel === 'link'}
	<div class="block-panel">
		<Input label="URL" bind:value={linkUrl} inputmode="url" placeholder="Pegá el enlace…" />
		<Button variant="ghost" onclick={() => void lookupLink()} loading={lookingUp} disabled={linkUrl.trim() === ''}>
			Ver cómo queda
		</Button>
		{#if lookupFail}<p class="block-hint" role="alert">No pude leer ese enlace. Revisá la URL.</p>{/if}
		{#if linkFound}
			<div class="block-linkprev">
				{#if linkFound.image}<img src={linkFound.image} alt="" class="h-16 w-16 object-cover" />{/if}
				<div>
					<p class="block-linktitle">{linkFound.title}</p>
					<p class="block-hint">{linkFound.site}</p>
				</div>
			</div>
			<Button variant="brand" onclick={addLink}>Agregar enlace</Button>
		{/if}
	</div>
{/if}

{#if blocks.length > 0}
	<ul class="flex flex-col gap-2" aria-label="Bloques agregados">
		{#each blocks as b (b.id)}
			<li class="flex items-center gap-2 border border-ink-200 bg-paper-raised px-3 py-2">
				<span class="flex-1 text-body text-ink-900">{summaryOf(b)}</span>
				<button type="button" class="block-x" onclick={() => removeBlock(b.id)} aria-label="Sacar bloque">
					<Icon name="X" tamano={20} decorativo />
				</button>
			</li>
		{/each}
	</ul>
{/if}

<style>
	.block-btn { display: inline-flex; min-height: 44px; align-items: center; gap: 0.5rem; border: 1px solid var(--color-ink-300); background: var(--color-paper); padding: 0 1rem; font-size: 1rem; font-weight: 600; cursor: pointer; }
	.block-btn.on { background: var(--color-ink-900); color: var(--color-paper); border-color: var(--color-ink-900); }
	.block-panel { display: flex; flex-direction: column; gap: 0.75rem; border: 1px solid var(--color-ink-200); background: var(--color-paper-raised); padding: 0.75rem; }
	.block-check { display: inline-flex; min-height: 44px; cursor: pointer; align-items: center; gap: 0.5rem; font-size: 1rem; }
	.block-add { align-self: flex-start; min-height: 44px; display: inline-flex; align-items: center; font-size: 1rem; font-weight: 600; color: var(--color-brand-ink); cursor: pointer; }
	.block-x { display: inline-flex; min-height: 44px; min-width: 44px; align-items: center; justify-content: center; cursor: pointer; }
	.block-hint { margin: 0; font-size: 0.875rem; opacity: 0.7; }
	.block-linkprev { display: flex; gap: 0.75rem; align-items: center; }
	.block-linktitle { margin: 0; font-weight: 700; font-size: 1rem; }
</style>
