<script lang="ts">
/**
 * @component AuthLayout
 * @description Marco único de las pantallas de acceso (DIS-23): bg ciudad
 *              no explorable con deriva lenta al 35 % degradado a paper en los
 *              bordes (en celular paper liso; sin deriva con reduced-motion),
 *              tarjeta-posta centrada (paper-raised, hairline, radio md,
 *              sombra lg) con cinta senal de 56×18 px a −4° arriba a la
 *              izquierda. Zonas AI (marca) / AD (pregunta+enlace) / CC
 *              (tarjeta 400 px, 440 en registro) / BC (nota). Sin header.
 */
import type { Snippet } from 'svelte';
import Logo from '$lib/diseno/primitives/Logo.svelte';

type Props = {
	titulo: string;
	/** 'base' = 400 px · 'registro' = 440 px · 'acceso' = 760 px (QR al lado). */
	ancho?: 'base' | 'registro' | 'acceso';
	pregunta?: string;
	enlaceTexto?: string;
	enlaceHref?: string;
	nota?: string;
	children: Snippet;
};

let {
	titulo,
	ancho = 'base',
	pregunta = '',
	enlaceTexto = '',
	enlaceHref = '',
	nota = '',
	children
}: Props = $props();
</script>

<section class="auth-marco vista-formulario" data-auth-marco={ancho}>
	<div class="auth-grilla">
		<div class="auth-marca">
			<Logo height={44} />
			<span class="auth-marca-nombre">Posta</span>
		</div>
		<section aria-label={titulo} class="auth-tarjeta round-lg">
			<h1 class="auth-titulo">{titulo}</h1>
			{@render children()}
		</section>
		<p class="auth-pie">
			{#if pregunta}<span class="auth-pregunta">{pregunta} </span>{/if}
			{#if enlaceTexto && enlaceHref}<a
					href={enlaceHref}
					class="font-semibold text-brand-ink underline underline-offset-4 hover:text-brand-hover">{enlaceTexto}</a
				>{/if}
		</p>
		{#if nota}<p class="auth-bc">{nota}</p>{/if}
	</div>
</section>

<style>
	.auth-marco {
		position: relative;
		overflow: clip;
		min-height: var(--h-view);
		display: flex;
	}
	.auth-grilla {
		position: relative;
		display: grid;
		width: 100%;
		max-width: 64rem;
		margin-inline: auto;
		padding: 1.5rem 1rem;
		gap: 1rem;
		justify-items: center;
		align-content: center;
		grid-template-rows: auto auto auto auto;
	}
	.auth-marca {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		color: var(--color-ink-900);
	}
	.auth-marca-nombre {
		font-family: var(--font-display);
		font-size: var(--text-display);
		font-weight: 600;
		letter-spacing: -0.015em;
	}
	/* Tarjeta: superficie elevada con filete superior de acento (simétrico). */
	.auth-tarjeta {
		position: relative;
		width: 448px;
		max-width: 100%;
		background: var(--color-paper-raised);
		border: 1px solid var(--color-ink-300);
		box-shadow: var(--shadow-lg);
		padding: 2rem 1.75rem 1.75rem;
	}
	.auth-tarjeta::before {
		content: '';
		position: absolute;
		top: -1px;
		left: 12%;
		right: 12%;
		height: 2px;
		background: linear-gradient(90deg, transparent, var(--color-brand), transparent);
	}
	/* El registro es largo: la página entera hace scroll y la tarjeta crece con
	 * el formulario. Antes la tarjeta tenía scroll interno y la acción principal
	 * quedaba fuera de vista al entrar. */
	.auth-marco[data-auth-marco='registro'] .auth-tarjeta {
		width: 480px;
	}
	/* Con QR la tarjeta es horizontal: el código entra cómodo al lado del form. */
	.auth-marco[data-auth-marco='acceso'] .auth-tarjeta {
		width: 760px;
	}
	.auth-marco[data-auth-marco='registro'] {
		overflow: visible;
	}
	.auth-marco[data-auth-marco='registro'] .auth-grilla {
		height: auto;
		padding-block: 2rem;
		grid-template-rows: auto auto auto auto;
	}
	.auth-titulo {
		font-family: var(--font-display);
		font-size: var(--text-display-lg);
		font-weight: 600;
		line-height: 1.1;
		text-align: center;
		padding-bottom: 1rem;
		margin-bottom: 1.25rem;
		border-bottom: 1px solid var(--color-ink-200);
	}
	.auth-pie {
		font-size: var(--text-body);
		color: var(--color-ink-600);
		text-align: center;
	}
	.auth-bc {
		font-size: var(--text-caption);
		color: var(--color-ink-500);
		text-align: center;
		max-width: 40ch;
	}
	@media (max-width: 639px) {
		.auth-tarjeta,
		.auth-marco[data-auth-marco='registro'] .auth-tarjeta,
		.auth-marco[data-auth-marco='acceso'] .auth-tarjeta {
			width: 100%;
		}
	}
</style>
