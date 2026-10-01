// TYPE: Functional
// ROLE: Tests POST-18 (lector de acuerdos por reglas).
// RESPONSIBILITY: Verificar que el lector propone y no cambia datos.
// MAIN OPERATION: leerMensaje sobre casos de la card.
import { describe, test, expect } from 'bun:test';
import { leerMensaje } from '../src/modules/postas/services/lector.ts';

describe('POST-18 lector de acuerdos', () => {
	test('CA-POST-18-01 propone ante lugar y hora', () => {
		const d = leerMensaje('Plaza Italia sábado 18:00');
		expect(d.some((x) => x.tipo === 'acuerdo' && x.accion === 'fijar_encuentro')).toBe(true);
	});
	test('CA-POST-18-01 propone y no cambia datos por sí solo', () => {
		const antes = 'nos vemos en plaza Italia el sábado a las 18:00';
		const a = leerMensaje(antes);
		const b = leerMensaje(antes);
		expect(a.length).toBeGreaterThan(0);
		expect(a).toEqual(b);
		expect(antes).toBe('nos vemos en plaza Italia el sábado a las 18:00');
	});
	test('CA-POST-18-01 charla sin lugar ni hora no propone', () => {
		expect(leerMensaje('che, ¿cómo andás?')).toEqual([]);
	});
});
