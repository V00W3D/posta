<script lang="ts">
/**
 * @component AuthLayout
 * @description Marco único de las pantallas de acceso (DIS-23): bg ciudad
 *              no explorable con deriva lenta al 35 % degradado a paper en los
 *              bordes (en celular paper liso; sin deriva con reduced-motion),
 *              tarjeta-papelito centrada (paper-raised, hairline, radio md,
 *              sombra lg) con cinta senal de 56×18 px a −4° arriba a la
 *              izquierda. Zonas AI (marca) / AD (pregunta+enlace) / CC
 *              (tarjeta 400 px, 440 en registro) / BC (nota). Sin header.
 */
import type { Snippet } from 'svelte';
import Logo from '$lib/design-system/primitives/Logo.svelte';

type Props = {
	titulo: string;
	/** 'base' = 400 px · 'registro' = 440 px (CC). */
	ancho?: 'base' | 'registro';
	pregunta?: string;
	enlaceTexto?: string;
	enlaceHref?: string;
	nota?: string;
	children: Snippet;
	/** El registro usa CI para su vista previa. */
	vistaPrevia?: Snippet;
};

let {
	titulo,
	ancho = 'base',
	pregunta = '',
	enlaceTexto = '',
	enlaceHref = '',
	nota = '',
	children,
	vistaPrevia
}: Props = $props();
</script>

<main class="auth-marco vista-formulario" data-auth-marco={ancho}>
	<div class="auth-ciudad" aria-hidden="true"></div>
	<div class="auth-grilla">
		<div class="auth-ai">
			<a href="/" class="text-ink-900" aria-label="Posta, inicio"><Logo variant="full" height={28} /></a>
		</div>
		<p class="auth-ad">
			{#if pregunta}<span class="auth-pregunta">{pregunta} </span>{/if}
			{#if enlaceTexto && enlaceHref}<a
					href={enlaceHref}
					class="font-semibold text-brand underline hover:text-brand-hover">{enlaceTexto}</a
				>{/if}
		</p>
		{#if vistaPrevia}
			<aside class="auth-ci">{@render vistaPrevia()}</aside>
		{/if}
		<section aria-label={titulo} class="auth-tarjeta">
			<span class="auth-cinta" aria-hidden="true"></span>
			<h1 class="auth-titulo">{titulo}</h1>
			{@render children()}
		</section>
		{#if nota}<p class="auth-bc">{nota}</p>{/if}
	</div>
</main>

<style>
	.auth-marco {
		position: relative;
		overflow: clip;
		background: var(--color-paper);
		min-height: var(--h-view);
	}
	/* Ciudad no explorable: deriva lenta al 35 % degradada a paper en bordes. */
	.auth-ciudad {
		position: absolute;
		inset: 0;
		opacity: 0.35;
		pointer-events: none;
		background:
			radial-gradient(120% 90% at 50% 110%, transparent 40%, var(--color-paper) 78%),
			radial-gradient(120% 90% at 50% -10%, transparent 40%, var(--color-paper) 78%),
			radial-gradient(100% 70% at 0% 50%, transparent 30%, var(--color-paper) 75%),
			radial-gradient(100% 70% at 100% 50%, transparent 30%, var(--color-paper) 75%),
			repeating-linear-gradient(30deg, var(--color-ink-300) 0 2px, transparent 2px 44px),
			repeating-linear-gradient(-30deg, var(--color-ink-300) 0 2px, transparent 2px 44px);
		animation: auth-deriva 60s linear infinite alternate;
	}
	@keyframes auth-deriva {
		from {
			transform: translateX(-12px);
		}
		to {
			transform: translateX(12px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.auth-ciudad {
			animation: none;
		}
	}
	.auth-grilla {
		position: relative;
		display: grid;
		gap: 0.75rem;
		width: 100%;
		max-width: 64rem;
		margin-inline: auto;
		padding: 1rem;
		grid-template-areas: 'ai' 'ad' 'cc' 'bc';
		justify-items: center;
		align-content: center;
	}
	.auth-ai {
		grid-area: ai;
		justify-self: start;
	}
	.auth-ad {
		grid-area: ad;
		font-size: var(--text-caption);
		color: var(--color-ink-600);
	}
	.auth-ci {
		display: none;
	}
	/* Tarjeta-papelito: paper-raised, hairline, radio md, sombra lg. */
	.auth-tarjeta {
		position: relative;
		grid-area: cc;
		width: min(100%, 400px);
		background: var(--color-paper-raised);
		border: 1px solid var(--color-ink-300);
		border-radius: var(--radius-md);
		box-shadow: var(--shadow-lg);
		padding: 1.5rem;
	}
	/* DIS-27: el registro es largo; su scroll es solo de la tarjeta
	 * (max-height = --h-view) con la acción pegada abajo (sticky en
	 * la página). El botón principal queda siempre en el viewport. */
	.auth-marco[data-auth-marco='registro'] .auth-tarjeta {
		max-height: 100%;
		min-height: 0;
		align-self: stretch;
		overflow-y: auto;
	}
	/* DIS-27: la grilla de registro mide exactamente --h-view (filas
	 * auto salvo la tarjeta, que absorbe el resto y desplaza solo ella);
	 * la acción pegada (sticky) queda siempre en el viewport. */
	.auth-marco[data-auth-marco='registro'] .auth-grilla {
		height: var(--h-view);
		max-height: var(--h-view);
		grid-template-rows: auto auto minmax(0, 1fr) auto;
	}
	.auth-marco[data-auth-marco='registro'] .auth-tarjeta {
		width: min(100%, 440px);
	}
	/* Cinta senal 56×18 px a −4° sobre el borde superior izquierdo. */
	.auth-cinta {
		position: absolute;
		top: -9px;
		left: 1.5rem;
		width: 56px;
		height: 18px;
		background: var(--color-senal);
		transform: rotate(-4deg);
		box-shadow: var(--shadow-sm);
	}
	/* Título display 30 px con regla hairline debajo. */
	.auth-titulo {
		font-family: var(--font-display);
		font-size: var(--text-display-lg); /* peldaño display-lg (DIS-02) */
		line-height: 1.1;
		padding-bottom: 0.5rem;
		border-bottom: 1px solid var(--color-ink-300);
		margin-bottom: 1rem;
	}
	.auth-bc {
		grid-area: bc;
		font-size: var(--text-caption);
		color: var(--color-ink-600);
		text-align: center;
		max-width: 40ch;
	}
	@media (min-width: 1024px) {
		.auth-grilla {
			grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
			grid-template-areas: 'ai ac ad' 'ci cc cd' 'bi bc bd';
			align-items: center;
		}
		.auth-ad {
			justify-self: end;
		}
		.auth-ci {
			display: block;
			grid-area: ci;
		}
	}
	@media (max-width: 639px) {
		/* Celular: paper liso, sin ciudad. */
		.auth-ciudad {
			display: none;
		}
		.auth-tarjeta {
			width: calc(100% - 32px);
		}
	}
</style>
