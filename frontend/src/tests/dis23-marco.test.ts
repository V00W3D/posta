import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const layout = readFileSync(
	new URL('../lib/features/auth/AuthLayout.svelte', import.meta.url),
	'utf8'
);
const login = readFileSync(new URL('../routes/login/+page.svelte', import.meta.url), 'utf8');
const register = readFileSync(
	new URL('../routes/register/+page.svelte', import.meta.url),
	'utf8'
);
const verify = readFileSync(new URL('../routes/verify/+page.svelte', import.meta.url), 'utf8');
const recovery = readFileSync(
	new URL('../routes/account-recovery/+page.svelte', import.meta.url),
	'utf8'
);
const reset = readFileSync(
	new URL('../routes/account-recovery/reset/+page.svelte', import.meta.url),
	'utf8'
);

function luminancia(hex: string): number {
	const c = [1, 3, 5].map((i) => {
		const v = parseInt(hex.slice(i, i + 2), 16) / 255;
		return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
	});
	return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

function contraste(a: string, b: string): number {
	const [claro, oscuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
	return (claro + 0.05) / (oscuro + 0.05);
}

describe('DIS-23 marco de acceso', () => {
	it('CA-DIS-23-01: las 5 pantallas usan AuthLayout y ninguna define su propio marco', () => {
		for (const [nombre, src] of Object.entries({ login, register, verify, recovery, reset })) {
			expect(src, `${nombre} usa AuthLayout`).toContain('AuthLayout');
			expect(src, `${nombre} sin marco propio max-w-5xl/max-w-6xl`).not.toMatch(
				/max-w-[56]xl/
			);
		}
	});

	it('CA-DIS-23-01: tarjeta 400 px (440 registro), cinta senal 56×18 a −4°, sin header', () => {
		expect(layout).toContain('400px');
		expect(layout).toContain('440px');
		expect(layout).toContain('56px');
		expect(layout).toContain('18px');
		expect(layout).toContain('rotate(-4deg)');
		expect(layout).not.toContain('<header');
	});

	it('CA-DIS-23-01: fondo ciudad 35 % con deriva, paper liso en celular, quieta con reduced-motion', () => {
		expect(layout).toContain('0.35');
		expect(layout).toContain('prefers-reduced-motion');
		expect(layout).toContain('639px');
	});

	it('CA-DIS-23-02: contraste AA del texto sobre la tarjeta (ink-600 sobre paper-raised)', () => {
		// Los hex se leen de app.css (archivo de tokens); el test no trae colores sueltos.
		const css = readFileSync(new URL('../app.css', import.meta.url), 'utf8');
		const tinta = css.match(/--color-ink-600:\s*(#[0-9a-fA-F]{6})/);
		const papel = css.match(/--color-paper-raised:\s*(#[0-9a-fA-F]{6})/);
		expect(tinta?.[1]).toBeDefined();
		expect(papel?.[1]).toBeDefined();
		const ratio = contraste(String(tinta?.[1]), String(papel?.[1]));
		expect(ratio).toBeGreaterThanOrEqual(4.5);
	});
});
