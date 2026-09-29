// Lógica pura de postas (sin DB).
// TYPE: Functional — tests deterministas del motor (lector, zona, estilo, idempotencia).
import { describe, test, expect } from 'bun:test';
import { leerMensaje } from '../src/modules/postas/services/lector.ts';
import { contiene, decidirZona } from '../src/modules/postas/services/zona.ts';
import { normalizarEstilo } from '../src/modules/postas/services/estilo.ts';
import {
	claveIdempotente,
	idemBuscar,
	idemGuardar,
	_resetIdem
} from '../src/modules/postas/services/idempotencia.ts';

describe('lector', () => {
	test('acuerdo básico con tildes y mayúsculas', () => {
		const d = leerMensaje('NOS VEMOS MAÑANA, ¿TE PARECE?');
		expect(d.some((x) => x.tipo === 'acuerdo' && x.accion === 'fijar_encuentro')).toBe(true);
	});
	test('charla común no detecta nada', () => {
		expect(leerMensaje('che, ¿cómo andás?')).toEqual([]);
	});
	test('entrega y cancelación', () => {
		expect(leerMensaje('Gracias, me llegó todo bien').some((x) => x.tipo === 'entrega')).toBe(true);
		expect(leerMensaje('al final no puedo, cancelo').some((x) => x.tipo === 'cancelacion')).toBe(
			true
		);
	});
});

describe('zona', () => {
	const cuadrado = [
		[0, 0],
		[0, 10],
		[10, 10],
		[10, 0]
	];
	test('cuadrado contiene y excluye', () => {
		expect(contiene(cuadrado, 5, 5)).toBe(true);
		expect(contiene(cuadrado, 20, 5)).toBe(false);
	});
	test('malformado no contiene', () => {
		expect(contiene({ a: 1 }, 0, 0)).toBe(false);
		expect(contiene([[0, 0]], 0, 0)).toBe(false);
	});
	test('decidir respeta la escrita y resuelve por punto', () => {
		const b = [{ name: 'centro', boundary: cuadrado }];
		expect(decidirZona(null, 5, 5, b)).toBe('centro');
		expect(decidirZona(null, 20, 20, b)).toBeNull();
		expect(decidirZona('vecina', 5, 5, b)).toBe('vecina');
		expect(decidirZona(null, null, null, b)).toBeNull();
	});
});

describe('estilo', () => {
	test('defaults sin campo', () => {
		const v = normalizarEstilo(null);
		expect(v).toEqual({
			borde: 'recto',
			intensidad: 1,
			textura: 'papel',
			fuente: 'texto',
			tinta: 'auto'
		});
	});
	test('fuera de lista es 400', () => {
		for (const e of [
			{ borde: 'nube' },
			{ intensidad: 9 },
			{ textura: 'marmol' },
			{ fuente: 'comic' },
			{ tinta: 'neon' }
		]) {
			let code = 0;
			try {
				normalizarEstilo(e);
			} catch (err) {
				code = (err as { status: number }).status;
			}
			expect(code).toBe(400);
		}
	});
});

describe('idempotencia', () => {
	test('key inválida es 400 y uuid v4 pasa', () => {
		expect(claveIdempotente(null)).toBeNull();
		const k = crypto.randomUUID();
		expect(claveIdempotente(k)).toBe(k);
		let code = 0;
		try {
			claveIdempotente('no-uuid');
		} catch (err) {
			code = (err as { status: number }).status;
		}
		expect(code).toBe(400);
	});
	test('guardar y reusar no crea otra', () => {
		_resetIdem();
		const k = crypto.randomUUID();
		expect(idemBuscar('u1', k)).toBeNull();
		idemGuardar('u1', k, '{"id":1}', '/postas/1', 201);
		expect(idemBuscar('u1', k)).toEqual({ cuerpo: '{"id":1}', location: '/postas/1', status: 201 });
		expect(idemBuscar('otro', k)).toBeNull();
	});
});
