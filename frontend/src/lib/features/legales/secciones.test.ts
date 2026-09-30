import { describe, expect, it } from 'vitest';
import { seccionarLegal } from './secciones';

const CUERPO = `Intro del doc.\n\n1. Cuenta: cuidá tu contraseña.\n2. Respeto sin dos puntos largos para probar recorte\n3. Cierre: fin.`;

describe('seccionarLegal', () => {
	it('separa intro y secciones con anclas estables', () => {
		const { intro, secciones } = seccionarLegal(CUERPO);
		expect(intro).toBe('Intro del doc.');
		expect(secciones.map((s) => s.id)).toEqual(['apartado-1', 'apartado-2', 'apartado-3']);
		expect(secciones[0]).toMatchObject({ titulo: 'Cuenta', texto: 'cuidá tu contraseña.' });
	});

	it('cuerpo vacío da intro vacía sin secciones', () => {
		expect(seccionarLegal('')).toEqual({ intro: '', secciones: [] });
	});
});
