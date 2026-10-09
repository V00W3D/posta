<!--
TYPE: Functional
ROLE: Hoja de exportación imprimible (EXP-01)
RESPONSIBILITY: Marco documento sobrio (marca, fecha, botón Imprimir que se
oculta en papel) para las vistas /exportar/post y /exportar/chat.
MAIN OPERATION: Slot de contenido + window.print(); sin chrome de app.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';

	type Props = {
		/** Título del documento (qué se exporta). */
		title: string;
		/** Fecha de generación legible. */
		when: string;
		/** Cuerpo del documento. */
		children: Snippet;
	};

	let { title, when, children }: Props = $props();
</script>

<article class="hoja">
	<header class="hoja-cab">
		<div>
			<p class="hoja-marca">Posta · copia de lectura</p>
			<h1>{title}</h1>
			<p class="hoja-fecha">Generada el {when}</p>
		</div>
		<div class="no-imprimir">
			<Button variant="brand" size="sm" onclick={() => window.print()}>Imprimir / PDF</Button>
		</div>
	</header>
	{@render children()}
	<footer class="hoja-pie">
		<p>Copia personal de lectura. Verificá el contenido vigente en la app: puede haber cambiado.</p>
	</footer>
</article>

<style>
	.hoja {
		max-width: 44rem;
		margin: 2rem auto;
		padding: 0 1rem 3rem;
		color: var(--color-ink-900);
	}
	.hoja-cab {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 1rem;
		border-bottom: 2px solid var(--color-ink-900);
		padding-bottom: 1rem;
		margin-bottom: 1.5rem;
	}
	.hoja h1 {
		font-size: 1.4rem;
		line-height: 1.25;
		margin: 0.25rem 0;
	}
	.hoja-marca {
		font-size: 0.8rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--color-brand);
	}
	.hoja-fecha {
		font-size: 0.85rem;
		color: var(--color-ink-600);
	}
	.hoja-pie {
		margin-top: 2rem;
		padding-top: 1rem;
		border-top: 1px solid var(--color-ink-300);
		font-size: 0.8rem;
		color: var(--color-ink-600);
	}
	@media print {
		.no-imprimir {
			display: none;
		}
		.hoja {
			margin: 0;
			max-width: none;
		}
	}
</style>
