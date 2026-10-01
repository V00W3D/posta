import { describe, expect, it } from 'vitest';
import { puedeCerrarSesion, bajaConfirmada } from '$lib/features/ajustes/seguridad';

describe('seguridad UI-14', () => {
	it('CA-UI-14-01: la actual no se cierra desde la lista, las demás sí', () => {
		expect(puedeCerrarSesion(true)).toBe(false);
		expect(puedeCerrarSesion(false)).toBe(true);
	});
	it('baja: solo BAJA exacta en mayúsculas confirma', () => {
		expect(bajaConfirmada('BAJA')).toBe(true);
		expect(bajaConfirmada('baja')).toBe(false);
		expect(bajaConfirmada(' BAJA ')).toBe(true);
		expect(bajaConfirmada('')).toBe(false);
	});
});
